import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ErrEmailAlreadyExists,
  ErrOTPMaxAttempt,
  ErrRefreshTokenRevoked,
  ErrUserNotFound,
  ErrorCodes,
  newDomainError,
} from '../../src/models/errors.js';
import { createAuthService } from '../../src/services/authService.js';
import { createOTP, OTP_TYPES } from '../../src/models/otp.js';
import { createRefreshToken } from '../../src/models/refreshToken.js';
import { hashRefreshToken } from '../../src/utils/token.js';

const cfg = {
  jwt: { secret: 'unit-test-secret-value-with-32-chars-min', accessTtlMinutes: 15 },
  refreshToken: { ttlDays: 30 },
  otp: { expireMinutes: 15, maxAttempts: 3 },
  mail: { from: 'noreply@test.local' },
};

const PASSWORD = 'rahasia123';

function buildUser(overrides = {}) {
  return {
    id: 1,
    uuid: 'uuid-1',
    name: 'Budi',
    email: 'budi@example.com',
    phone: '081234567890',
    passwordHash: bcrypt.hashSync(PASSWORD, 4),
    roleId: 2,
    isActive: true,
    emailVerifiedAt: new Date(),
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildHarness({ user = buildUser(), role = { id: 2, name: 'user' }, otp = null, refresh = null } = {}) {
  const state = {
    users: user ? [user] : [],
    otps: otp ? [otp] : [],
    refreshTokens: refresh ? [refresh] : [],
    createdRefresh: [],
    revoked: [],
    revokedAll: [],
  };

  const notFound = newDomainError(ErrorCodes.UserNotFound, 'user not found');

  const userRepository = {
    async findById(id) {
      const found = state.users.find((item) => item.id === id);
      if (!found) throw notFound;
      return { ...found };
    },
    async findByEmail(email) {
      const found = state.users.find((item) => item.email === email);
      if (!found) throw ErrUserNotFound;
      return { ...found };
    },
    async findByPhone(phone) {
      const found = state.users.find((item) => item.phone === phone);
      if (!found) throw ErrUserNotFound;
      return { ...found };
    },
    async create(entity) {
      const created = { ...entity, id: 99 };
      state.users.push(created);
      return created;
    },
    async update(entity) {
      const index = state.users.findIndex((item) => item.id === entity.id);
      if (index >= 0) state.users[index] = { ...entity };
    },
    async updateLastLogin(id, when) {
      const index = state.users.findIndex((item) => item.id === id);
      if (index >= 0) state.users[index].lastLoginAt = when;
    },
  };

  const roleRepository = {
    async findByName(name) {
      if (!role || role.name !== name) throw newDomainError(ErrorCodes.RoleNotFound, 'role not found');
      return role;
    },
    async findById(id) {
      if (!role || role.id !== id) throw newDomainError(ErrorCodes.RoleNotFound, 'role not found');
      return role;
    },
  };

  const otpRepository = {
    async create(entity) {
      const created = { ...entity, id: state.otps.length + 1 };
      state.otps.push(created);
      return created;
    },
    async findByUserAndType(userId, type) {
      const found = state.otps.filter((item) => item.userId === userId && item.type === type).pop();
      if (!found) throw newDomainError(ErrorCodes.OTPNotFound, 'otp not found');
      return { ...found };
    },
    async update(entity) {
      const index = state.otps.findIndex((item) => item.id === entity.id);
      if (index >= 0) state.otps[index] = { ...entity };
    },
    async remove(id) {
      state.otps = state.otps.filter((item) => item.id !== id);
    },
  };

  const refreshTokenRepository = {
    async create(entity) {
      state.createdRefresh.push(entity);
      state.refreshTokens.push({ ...entity, id: state.refreshTokens.length + 1 });
    },
    async findByTokenHash(hash) {
      const found = state.refreshTokens.find((item) => item.tokenHash === hash);
      if (!found) throw newDomainError(ErrorCodes.RefreshTokenNotFound, 'refresh token not found');
      return found;
    },
    async revoke(id) {
      state.revoked.push(id);
    },
    async revokeAllByUserId(userId) {
      state.revokedAll.push(userId);
    },
  };

  const mailer = {
    sentOtp: [],
    sentReset: [],
    async sendOTP(email, name, code) {
      this.sentOtp.push({ email, name, code });
    },
    async sendPasswordResetOTP(email, name, code) {
      this.sentReset.push({ email, name, code });
    },
  };

  const service = createAuthService({
    userRepository,
    roleRepository,
    otpRepository,
    refreshTokenRepository,
    mailer,
    cfg,
  });

  return { service, state, mailer };
}

describe('authService.register', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('menolak password dan confirm password berbeda', async () => {
    const { service } = buildHarness();
    await expect(
      service.register({ name: 'A', email: 'a@b.com', phone: '081234567890', password: 'x'.repeat(8), confirmPassword: 'y' }),
    ).rejects.toThrow('password and confirm password do not match');
  });

  it('menolak email duplikat', async () => {
    const { service } = buildHarness();
    await expect(
      service.register({
        name: 'Budi',
        email: 'budi@example.com',
        phone: '089999999999',
        password: PASSWORD,
        confirmPassword: PASSWORD,
      }),
    ).rejects.toBe(ErrEmailAlreadyExists);
  });

  it('mendaftarkan user baru dengan OTP dan is_active=false', async () => {
    const { service, state, mailer } = buildHarness({ user: null });

    const created = await service.register({
      name: '  Siti  ',
      email: '  SITI@Example.com ',
      phone: ' 081234567891 ',
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });

    expect(created.email).toBe('siti@example.com');
    expect(created.name).toBe('Siti');
    expect(created.isActive).toBe(false);
    expect(state.otps).toHaveLength(1);
    expect(state.otps[0].type).toBe(OTP_TYPES.register);
    expect(mailer.sentOtp).toHaveLength(1);
  });

  it('tetap sukses meski pengiriman OTP gagal', async () => {
    const { service, mailer } = buildHarness({ user: null });
    mailer.sendOTP = async () => {
      throw new Error('brevo down');
    };

    await expect(
      service.register({
        name: 'Siti',
        email: 'siti@example.com',
        phone: '081234567891',
        password: PASSWORD,
        confirmPassword: PASSWORD,
      }),
    ).resolves.toMatchObject({ email: 'siti@example.com' });
  });
});

describe('authService.verifyEmail', () => {
  function harnessWithOtp({ code = '123456', attempts = 0, expired = false, verifiedAt = null } = {}) {
    const user = buildUser({ isActive: false, emailVerifiedAt: null });
    const otp = createOTP({
      userId: user.id,
      type: OTP_TYPES.register,
      codeHash: bcrypt.hashSync(code, 4),
      expiresAt: new Date(Date.now() + (expired ? -60_000 : 300_000)),
      attempts,
    });
    otp.id = 1;
    otp.verifiedAt = verifiedAt;

    return buildHarness({ user, otp });
  }

  it('mengaktifkan user saat OTP benar', async () => {
    const { service, state } = harnessWithOtp();

    const result = await service.verifyEmail({ email: 'budi@example.com', otp: '123456' });

    expect(result.isActive).toBe(true);
    expect(result.emailVerifiedAt).toBeInstanceOf(Date);
    expect(state.users[0].isActive).toBe(true);
    expect(state.otps).toHaveLength(0);
  });

  it('menambah attempts saat OTP salah', async () => {
    const { service, state } = harnessWithOtp();

    await expect(service.verifyEmail({ email: 'budi@example.com', otp: '000000' })).rejects.toMatchObject({
      code: ErrorCodes.OTPInvalid,
    });
    expect(state.otps[0].attempts).toBe(1);
  });

  it('menolak OTP expired', async () => {
    const { service } = harnessWithOtp({ expired: true });
    await expect(service.verifyEmail({ email: 'budi@example.com', otp: '123456' })).rejects.toMatchObject({
      code: ErrorCodes.OTPExpired,
    });
  });

  it('menolak OTP yang sudah melewati batas attempts', async () => {
    const { service } = harnessWithOtp({ attempts: 3 });
    await expect(service.verifyEmail({ email: 'budi@example.com', otp: '123456' })).rejects.toBe(ErrOTPMaxAttempt);
  });

  it('menolak user yang tidak ada dengan 404 user not found', async () => {
    const { service } = buildHarness({ user: null });
    await expect(service.verifyEmail({ email: 'nobody@example.com', otp: '123456' })).rejects.toMatchObject({
      code: ErrorCodes.UserNotFound,
    });
  });
});

describe('authService.login', () => {
  it('mengembalikan token pair saat kredensial benar', async () => {
    const { service, state } = buildHarness();

    const result = await service.login({ email: 'BUDI@example.com', password: PASSWORD });

    expect(result.accessToken).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(result.refreshToken).toMatch(/^[0-9a-f]{64}$/);
    expect(result.expiresIn).toBe(900);
    expect(state.createdRefresh).toHaveLength(1);
  });

  it('menolak email tidak terdaftar dengan invalid credentials', async () => {
    const { service } = buildHarness({ user: null });
    await expect(service.login({ email: 'x@y.com', password: PASSWORD })).rejects.toMatchObject({
      code: ErrorCodes.InvalidCredentials,
    });
  });

  it('menolak akun belum verifikasi', async () => {
    const { service } = buildHarness({ user: buildUser({ isActive: false, emailVerifiedAt: null }) });
    await expect(service.login({ email: 'budi@example.com', password: PASSWORD })).rejects.toMatchObject({
      code: ErrorCodes.EmailNotVerified,
    });
  });

  it('menolak akun inactive yang sudah pernah verifikasi', async () => {
    const { service } = buildHarness({ user: buildUser({ isActive: false }) });
    await expect(service.login({ email: 'budi@example.com', password: PASSWORD })).rejects.toMatchObject({
      code: ErrorCodes.UserInactive,
    });
  });

  it('menolak password salah', async () => {
    const { service } = buildHarness();
    await expect(service.login({ email: 'budi@example.com', password: 'salahbanget' })).rejects.toMatchObject({
      code: ErrorCodes.InvalidCredentials,
    });
  });
});

describe('authService.refresh', () => {
  function harnessWithRefresh({ revoked = false, expired = false } = {}) {
    const user = buildUser();
    const raw = 'a'.repeat(64);
    const stored = createRefreshToken({
      uuid: 'rt-1',
      userId: user.id,
      tokenHash: hashRefreshToken(raw),
      expiresAt: new Date(Date.now() + (expired ? -1000 : 3_600_000)),
    });
    stored.id = 1;
    stored.revokedAt = revoked ? new Date() : null;

    return { ...buildHarness({ user, refresh: stored }), raw };
  }

  it('merotasi token lalu me-revoke token lama', async () => {
    const { service, state, raw } = harnessWithRefresh();

    const result = await service.refresh({ refreshToken: raw });

    expect(result.refreshToken).not.toBe(raw);
    expect(state.revoked).toEqual([1]);
  });

  it('menolak token yang sudah di-revoke', async () => {
    const { service, raw } = harnessWithRefresh({ revoked: true });
    await expect(service.refresh({ refreshToken: raw })).rejects.toBe(ErrRefreshTokenRevoked);
  });

  it('menolak token expired', async () => {
    const { service, raw } = harnessWithRefresh({ expired: true });
    await expect(service.refresh({ refreshToken: raw })).rejects.toMatchObject({
      code: ErrorCodes.RefreshTokenExpired,
    });
  });

  it('menolak token tidak dikenal', async () => {
    const { service } = buildHarness();
    await expect(service.refresh({ refreshToken: 'b'.repeat(64) })).rejects.toMatchObject({
      code: ErrorCodes.RefreshTokenNotFound,
    });
  });
});

describe('authService.logout', () => {
  it('idempoten untuk token yang sudah revoked', async () => {
    const raw = 'c'.repeat(64);
    const stored = createRefreshToken({
      uuid: 'rt-2',
      userId: 1,
      tokenHash: hashRefreshToken(raw),
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    stored.id = 2;
    stored.revokedAt = new Date();

    const { service, state } = buildHarness({ refresh: stored });
    await expect(service.logout(raw)).resolves.toBeUndefined();
    expect(state.revoked).toEqual([]);
  });

  it('menolak token kosong', async () => {
    const { service } = buildHarness();
    await expect(service.logout('   ')).rejects.toMatchObject({ code: ErrorCodes.RefreshTokenNotFound });
  });
});

describe('authService.forgotPassword', () => {
  it('tidak melakukan apa pun untuk email tidak terdaftar', async () => {
    const { service, state, mailer } = buildHarness({ user: null });
    await expect(service.forgotPassword('nobody@example.com')).resolves.toBeUndefined();
    expect(state.otps).toHaveLength(0);
    expect(mailer.sentReset).toHaveLength(0);
  });

  it('mengirim OTP reset untuk user aktif', async () => {
    const { service, state, mailer } = buildHarness();
    await service.forgotPassword('budi@example.com');

    expect(state.otps).toHaveLength(1);
    expect(state.otps[0].type).toBe(OTP_TYPES.forgotPassword);
    expect(mailer.sentReset).toHaveLength(1);
  });

  it('tidak mengirim apa pun untuk user inactive', async () => {
    const { service, mailer } = buildHarness({ user: buildUser({ isActive: false }) });
    await service.forgotPassword('budi@example.com');
    expect(mailer.sentReset).toHaveLength(0);
  });
});

describe('authService.resetPassword', () => {
  function harnessWithResetOtp({ code = '654321' } = {}) {
    const user = buildUser();
    const otp = createOTP({
      userId: user.id,
      type: OTP_TYPES.forgotPassword,
      codeHash: bcrypt.hashSync(code, 4),
      expiresAt: new Date(Date.now() + 300_000),
      attempts: 0,
    });
    otp.id = 1;

    return buildHarness({ user, otp });
  }

  it('mengganti password lalu mencabut semua refresh token', async () => {
    const { service, state } = harnessWithResetOtp();

    await service.resetPassword({
      email: 'budi@example.com',
      otp: '654321',
      password: 'barupassword123',
      confirmPassword: 'barupassword123',
    });

    const updated = state.users[0];
    await expect(bcrypt.compare('barupassword123', updated.passwordHash)).resolves.toBe(true);
    expect(state.revokedAll).toEqual([1]);
    expect(state.otps).toHaveLength(0);
  });

  it('menolak password tidak cocok', async () => {
    const { service } = harnessWithResetOtp();
    await expect(
      service.resetPassword({
        email: 'budi@example.com',
        otp: '654321',
        password: 'barupassword123',
        confirmPassword: 'beda123456789',
      }),
    ).rejects.toThrow('password and confirm password do not match');
  });

  it('menolak OTP salah', async () => {
    const { service } = harnessWithResetOtp();
    await expect(
      service.resetPassword({
        email: 'budi@example.com',
        otp: '000000',
        password: 'barupassword123',
        confirmPassword: 'barupassword123',
      }),
    ).rejects.toMatchObject({ code: ErrorCodes.OTPInvalid });
  });

  it('menolak user tidak ada', async () => {
    const { service } = buildHarness({ user: null });
    await expect(
      service.resetPassword({
        email: 'nobody@example.com',
        otp: '654321',
        password: 'barupassword123',
        confirmPassword: 'barupassword123',
      }),
    ).rejects.toMatchObject({ code: ErrorCodes.UserNotFound });
  });
});
