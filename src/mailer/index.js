import config from '../config/index.js';
import logger from '../utils/logger.js';

const BREVO_TIMEOUT_MS = 15_000;
const MAX_ERROR_BODY = 4 * 1024;

export class MailerError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MailerError';
  }
}

/**
 * Kirim email via Brevo HTTP API (POST {BREVO_API_URL}).
 * Payload, header, dan pesan error mengikuti implementasi referensi.
 */
async function sendViaBrevoApi({ toEmail, toName, subject, textContent }) {
  const from = config.mail.from;
  const appName = config.appName;
  const apiKey = String(config.mail.brevoApiKey ?? '').trim();

  if (!from) {
    throw new MailerError('mailer: from belum dikonfigurasi (cek SMTP_FROM)');
  }

  if (!apiKey) {
    throw new MailerError('mailer: BREVO_API_KEY kosong — isi BREVO_API_KEY di .env');
  }

  const payload = {
    sender: { name: appName, email: from },
    to: [{ email: toEmail, name: toName }],
    subject,
    textContent,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(config.mail.brevoApiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new MailerError(`mailer: Brevo API request gagal: timeout setelah ${BREVO_TIMEOUT_MS / 1000} detik`);
    }
    throw new MailerError(`mailer: Brevo API request gagal: ${error?.message ?? error}`);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let body = '';
    try {
      body = String(await response.text()).slice(0, MAX_ERROR_BODY);
    } catch {
      body = '';
    }

    throw new MailerError(
      `mailer: Brevo API ditolak (status ${response.status}): ${body.trim()} — pastikan BREVO_API_KEY benar dan sender ${from} terverifikasi`,
    );
  }
}

function registrationBody(appName, toName, otpCode) {
  return `Halo ${toName},

Terima kasih telah mendaftar di ${appName}.
Kode OTP verifikasi email kamu adalah:

    ${otpCode}

Kode berlaku 15 menit. Jangan bagikan kode ini ke siapa pun.

Jika kamu tidak merasa mendaftar, abaikan email ini.
`;
}

function passwordResetBody(appName, toName, otpCode) {
  return `Halo ${toName},

Kami menerima permintaan untuk mereset password akun ${appName} kamu.
Kode OTP reset password kamu adalah:

    ${otpCode}

Kode berlaku 15 menit. Jangan bagikan kode ini ke siapa pun.

Jika kamu tidak merasa meminta reset password, abaikan email ini dan password kamu tidak akan diubah.
`;
}

export function createMailer() {
  return {
    /**
     * Kirim kode OTP verifikasi registrasi.
     */
    async sendOTP(toEmail, toName, otpCode) {
      const email = String(toEmail ?? '').trim();
      if (!email) {
        throw new MailerError('mailer: tujuan email kosong');
      }

      const apiKey = String(config.mail.brevoApiKey ?? '').trim();
      logger.info(`mailer: mencoba Brevo API (key=${apiKey.length} char) ke ${email} ...`);

      try {
        await sendViaBrevoApi({
          toEmail: email,
          toName,
          subject: `[${config.appName}] Kode Verifikasi Email`,
          textContent: registrationBody(config.appName, toName, otpCode),
        });
      } catch (error) {
        logger.error(`mailer: Brevo API gagal: ${error?.message ?? error}`);
        throw error;
      }

      logger.info(`mailer: OTP terkirim ke ${email} via Brevo API (from=${config.mail.from})`);
    },

    /**
     * Kirim kode OTP reset password.
     */
    async sendPasswordResetOTP(toEmail, toName, otpCode) {
      const email = String(toEmail ?? '').trim();
      if (!email) {
        throw new MailerError('mailer: tujuan email kosong');
      }

      const apiKey = String(config.mail.brevoApiKey ?? '').trim();
      logger.info(`mailer: mencoba Brevo API (key=${apiKey.length} char) ke ${email} ...`);

      try {
        await sendViaBrevoApi({
          toEmail: email,
          toName,
          subject: `[${config.appName}] Kode Reset Password`,
          textContent: passwordResetBody(config.appName, toName, otpCode),
        });
      } catch (error) {
        logger.error(`mailer: Brevo API gagal: ${error?.message ?? error}`);
        throw error;
      }

      logger.info(`mailer: OTP reset password terkirim ke ${email} via Brevo API (from=${config.mail.from})`);
    },
  };
}

export default createMailer;
