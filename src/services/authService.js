import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  generateOtpCode,
} from '../utils/token.js';
import { createOTP, OTP_TYPES } from '../models/otp.js';
import {
  ErrEmailAlreadyExists,
  ErrPhoneAlreadyExists,
  ErrUserNotFound,
  ErrInvalidCredentials,
  ErrEmailNotVerified,
  ErrUserInactive,
  ErrEmailAlreadyVerified,
  ErrOTPNotFound,
  ErrOTPExpired,
  ErrOTPMaxAttempt,
  ErrOTPInvalid,
  ErrRefreshTokenNotFound,
  ErrRefreshTokenRevoked,
  ErrRefreshTokenExpired,
  newDomainError,
  ErrorCodes,
} from '../models/errors.js';

const BCRYPT_ROUNDS = 10;
const DEFAULT_ROLE = 'user';

export const PASSWORD_MISMATCH_MESSAGE = 'password and confirm password do not match';

function normalizeEmail(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function normalizeText(value) {
  return String(value ?? '').trim();
}

function isPasswordMismatch(error) {
  return error?.message === PASSWORD_MISMATCH_MESSAGE;
}

/**
 * AuthService — seluruh business logic autentikasi.
 * Tidak mengimpor Express maupun driver database.
 */
export function createAuthService({ userRepository, roleRepository, otpRepository, refreshTokenRepository, mailer, cfg = config }) {
  const accessTtlSeconds = Math.floor(cfg.jwt.accessTtlMinutes * 60);
  const refreshTtlMs = cfg.refreshToken.ttlDays * 24 * 60 * 60 * 1000;
  const otpTtlMs = cfg.otp.expireMinutes * 60 * 1000;

  async function issueOtp(user, type) {
    const code = generateOtpCode(6);
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);

    await otpRepository.create(
      createOTP({
        userId: user.id,
        type,
        codeHash,
        expiresAt: new Date(Date.now() + otpTtlMs),
        attempts: 0,
      }),
    );

    if (!mailer) return;

    if (type === OTP_TYPES.forgotPassword) {
      await mailer.sendPasswordResetOTP(user.email, user.name, code);
    } else {
      await mailer.sendOTP(user.email, user.name, code);
    }
  }

  async function issueRegisterOtp(user) {
    try {
      await issueOtp(user, OTP_TYPES.register);
    } catch (error) {
      logger.error(
        `failed to send register OTP to ${user.email} from=${cfg.mail.from}: ${error?.message ?? error}`,
      );
      // User tetap terdaftar — client bisa memakai /auth/resend-otp.
    }
  }

  async function roleNameOf(user) {
    try {
      const role = await roleRepository.findById(user.roleId);
      return role?.name ?? '';
    } catch {
      return '';
    }
  }

  async function issueTokens(user) {
    const roleName = await roleNameOf(user);
    const accessToken = generateAccessToken(
      cfg.jwt.secret,
      { userId: user.id, uuid: user.uuid, email: user.email, role: roleName },
      accessTtlSeconds,
    );

    const pair = generateRefreshToken();

    await refreshTokenRepository.create({
      uuid: pair.uuid,
      userId: user.id,
      tokenHash: pair.hash,
      expiresAt: new Date(Date.now() + refreshTtlMs),
    });

    return { accessToken, refreshToken: pair.token, expiresIn: accessTtlSeconds };
  }

  /**
   * Verifikasi OTP milik user pada tipe tertentu. Melempar domain error
   * yang sama dengan acuan dan menambah attempts ketika kode salah.
   */
  async function assertValidOtp(user, type, code) {
    const stored = await otpRepository.findByUserAndType(user.id, type).catch((error) => {
      if (error === ErrOTPNotFound) return null;
      throw error;
    });

    if (!stored) throw ErrOTPNotFound;
    if (stored.verifiedAt) throw ErrOTPNotFound;
    if (new Date(stored.expiresAt).getTime() <= Date.now()) throw ErrOTPExpired;
    if (stored.attempts >= cfg.otp.maxAttempts) throw ErrOTPMaxAttempt;

    const matches = await bcrypt.compare(code, stored.codeHash);
    if (!matches) {
      stored.attempts += 1;
      await otpRepository.update(stored).catch(() => {});
      throw ErrOTPInvalid;
    }

    return stored;
  }

  return {
    /**
     * Register user baru dan kirim OTP verifikasi (kegagalan kirim tidak fatal).
     */
    async register(input) {
      if (input.password !== input.confirmPassword) {
        throw new Error(PASSWORD_MISMATCH_MESSAGE);
      }

      const name = normalizeText(input.name);
      const email = normalizeEmail(input.email);
      const phone = normalizeText(input.phone);

      const existingByEmail = await userRepository.findByEmail(email).catch((error) => {
        if (error === ErrUserNotFound) return null;
        throw error;
      });
      if (existingByEmail) throw ErrEmailAlreadyExists;

      const existingByPhone = await userRepository.findByPhone(phone).catch((error) => {
        if (error === ErrUserNotFound) return null;
        throw error;
      });
      if (existingByPhone) throw ErrPhoneAlreadyExists;

      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

      const role = await roleRepository.findByName(DEFAULT_ROLE).catch((error) => {
        logger.error(`failed to find user role: ${error?.message ?? error}`);
        throw new Error('system configuration error');
      });

      const user = await userRepository
        .create({
          uuid: crypto.randomUUID(),
          name,
          email,
          phone,
          passwordHash,
          roleId: role.id,
          isActive: false,
        })
        .catch((error) => {
          if (error === ErrEmailAlreadyExists || error === ErrPhoneAlreadyExists) throw error;
          logger.error(`failed to create user: ${error?.message ?? error}`);
          throw new Error('failed to create user');
        });

      await issueRegisterOtp(user);

      return user;
    },

    /**
     * Cocokkan OTP register lalu aktifkan user.
     */
    async verifyEmail(input) {
      const email = normalizeEmail(input.email);
      const code = normalizeText(input.otp);
      if (email === '' || code === '') throw ErrOTPNotFound;

      const user = await userRepository.findByEmail(email).catch((error) => {
        if (error === ErrUserNotFound) throw ErrUserNotFound;
        throw error;
      });

      if (user.emailVerifiedAt) throw ErrEmailAlreadyVerified;

      const stored = await assertValidOtp(user, OTP_TYPES.register, code);

      user.emailVerifiedAt = new Date();
      user.isActive = true;

      try {
        await userRepository.update(user);
      } catch (error) {
        logger.error(`verify update user failed: ${error?.message ?? error}`);
        throw new Error('failed to verify email');
      }

      await otpRepository.remove(stored.id).catch(() => {});

      return user;
    },

    /**
     * Buat OTP register baru lalu kirim ulang.
     */
    async resendOtp(email) {
      const normalized = normalizeEmail(email);
      if (normalized === '') throw ErrUserNotFound;

      const user = await userRepository.findByEmail(normalized).catch((error) => {
        if (error === ErrUserNotFound) throw ErrUserNotFound;
        throw error;
      });

      if (user.emailVerifiedAt) throw ErrEmailAlreadyVerified;

      try {
        await issueOtp(user, OTP_TYPES.register);
      } catch (error) {
        logger.error(`resend OTP to ${normalized} failed: ${error?.message ?? error}`);
        throw new Error(`failed to send verification email: ${error?.message ?? error}`);
      }
    },

    /**
     * Verifikasi email+password lalu terbitkan access token dan refresh token.
     */
    async login(input) {
      const email = normalizeEmail(input.email);

      const user = await userRepository.findByEmail(email).catch((error) => {
        if (error === ErrUserNotFound) throw ErrInvalidCredentials;
        logger.error(`login FindByEmail failed: ${error?.message ?? error}`);
        throw new Error('failed to process login');
      });

      if (!user.isActive) {
        if (!user.emailVerifiedAt) throw ErrEmailNotVerified;
        throw ErrUserInactive;
      }

      const matches = await bcrypt.compare(input.password, user.passwordHash);
      if (!matches) throw ErrInvalidCredentials;

      const tokens = await issueTokens(user);

      // Catat login terakhir — kegagalan tidak menggagalkan login.
      user.lastLoginAt = new Date();
      try {
        await userRepository.update(user);
      } catch (error) {
        logger.error(`login update last_login_at failed: ${error?.message ?? error}`);
      }

      return { user, ...tokens };
    },

    /**
     * Rotasi refresh token: terbitkan pair baru lalu revoke token lama.
     */
    async refresh(input) {
      const raw = normalizeText(input.refreshToken);
      if (raw === '') throw ErrRefreshTokenNotFound;

      const stored = await refreshTokenRepository.findByTokenHash(hashRefreshToken(raw)).catch(() => {
        throw ErrRefreshTokenNotFound;
      });

      if (stored.revokedAt) throw ErrRefreshTokenRevoked;
      if (new Date(stored.expiresAt).getTime() <= Date.now()) throw ErrRefreshTokenExpired;

      const user = await userRepository.findById(stored.userId).catch((error) => {
        if (error === ErrUserNotFound) throw ErrUserNotFound;
        throw error;
      });

      if (!user.isActive) throw ErrUserInactive;

      const tokens = await issueTokens(user);

      // Revoke token lama setelah token baru berhasil disimpan.
      try {
        await refreshTokenRepository.revoke(stored.id);
      } catch (error) {
        logger.error(`refresh revoke old token failed: ${error?.message ?? error}`);
      }

      return { user, ...tokens };
    },

    /**
     * Revoke refresh token. Idempoten: token yang sudah revoked tetap sukses.
     */
    async logout(refreshToken) {
      const raw = normalizeText(refreshToken);
      if (raw === '') throw ErrRefreshTokenNotFound;

      const stored = await refreshTokenRepository.findByTokenHash(hashRefreshToken(raw)).catch(() => {
        throw ErrRefreshTokenNotFound;
      });

      if (stored.revokedAt) return;

      try {
        await refreshTokenRepository.revoke(stored.id);
      } catch (error) {
        logger.error(`logout revoke failed: ${error?.message ?? error}`);
        throw new Error('failed to logout');
      }
    },

    /**
     * Kirim OTP reset password. Selalu sukses untuk mencegah enumeration.
     */
    async forgotPassword(email) {
      const normalized = normalizeEmail(email);
      if (normalized === '') return;

      const user = await userRepository.findByEmail(normalized).catch(() => null);
      if (!user) return;
      if (!user.isActive) return;

      try {
        await issueOtp(user, OTP_TYPES.forgotPassword);
      } catch (error) {
        logger.error(`forgot password OTP to ${normalized} failed: ${error?.message ?? error}`);
      }
    },

    /**
     * Verifikasi OTP reset password, ganti password, lalu revoke semua refresh token.
     */
    async resetPassword(input) {
      if (input.password !== input.confirmPassword) {
        throw new Error(PASSWORD_MISMATCH_MESSAGE);
      }

      const email = normalizeEmail(input.email);
      const code = normalizeText(input.otp);
      if (email === '' || code === '') throw ErrOTPNotFound;

      const user = await userRepository.findByEmail(email).catch((error) => {
        if (error === ErrUserNotFound) throw ErrUserNotFound;
        throw error;
      });

      const stored = await assertValidOtp(user, OTP_TYPES.forgotPassword, code);

      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      user.passwordHash = passwordHash;

      try {
        await userRepository.update(user);
      } catch (error) {
        logger.error(`reset password update failed: ${error?.message ?? error}`);
        throw new Error('failed to reset password');
      }

      try {
        await refreshTokenRepository.revokeAllByUserId(user.id);
      } catch (error) {
        logger.error(`reset password revoke tokens failed: ${error?.message ?? error}`);
      }

      await otpRepository.remove(stored.id).catch(() => {});
    },
  };
}

export { isPasswordMismatch, newDomainError, ErrorCodes };

export default createAuthService;
