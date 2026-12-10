import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../../src/config/index.js';
import { createMailer, MailerError } from '../../src/mailer/index.js';

const originalKey = config.mail.brevoApiKey;
const originalFrom = config.mail.from;

function mockFetch(response, { ok = true, status = 200, text = '' } = {}) {
  const fetchMock = vi.fn(async () => ({
    ok,
    status,
    text: async () => text,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('mailer Brevo', () => {
  beforeEach(() => {
    config.mail.brevoApiKey = 'test-brevo-key';
    config.mail.from = 'noreply@firstapp.local';
  });

  afterEach(() => {
    config.mail.brevoApiKey = originalKey;
    config.mail.from = originalFrom;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mengirim payload Brevo yang benar untuk OTP registrasi', async () => {
    const fetchMock = mockFetch(null);

    await createMailer().sendOTP('budi@example.com', 'Budi', '123456');

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(config.mail.brevoApiUrl);
    expect(options.method).toBe('POST');
    expect(options.headers['api-key']).toBe('test-brevo-key');

    const payload = JSON.parse(options.body);
    expect(payload.sender.email).toBe('noreply@firstapp.local');
    expect(payload.to).toEqual([{ email: 'budi@example.com', name: 'Budi' }]);
    expect(payload.subject).toContain('Kode Verifikasi Email');
    expect(payload.textContent).toContain('123456');
  });

  it('mengirim payload dengan subject reset password', async () => {
    const fetchMock = mockFetch(null);

    await createMailer().sendPasswordResetOTP('budi@example.com', 'Budi', '654321');

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.subject).toContain('Kode Reset Password');
    expect(payload.textContent).toContain('654321');
  });

  it('meneruskan error non-2xx sebagai MailerError', async () => {
    mockFetch(null, { ok: false, status: 401, text: 'unauthorized' });

    await expect(createMailer().sendOTP('budi@example.com', 'Budi', '123456')).rejects.toBeInstanceOf(MailerError);
    await expect(createMailer().sendOTP('budi@example.com', 'Budi', '123456')).rejects.toThrow(/status 401/);
  });

  it('melempar error jelas saat API key kosong', async () => {
    config.mail.brevoApiKey = '';
    const fetchMock = mockFetch(null);

    await expect(createMailer().sendOTP('budi@example.com', 'Budi', '123456')).rejects.toThrow(/BREVO_API_KEY kosong/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('melempar error saat tujuan email kosong', async () => {
    await expect(createMailer().sendOTP('   ', 'Budi', '123456')).rejects.toThrow(/tujuan email kosong/);
  });

  it('melempar MailerError saat fetch gagal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down');
      }),
    );

    await expect(createMailer().sendOTP('budi@example.com', 'Budi', '123456')).rejects.toThrow(/network down/);
  });
});
