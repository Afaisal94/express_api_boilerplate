import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const JWT_ALGORITHM = 'HS256';

export class TokenError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'TokenError';
    this.cause = cause;
  }
}

/**
 * Access token JWT HS256 dengan claims yang identik dengan acuan.
 */
export function generateAccessToken(secret, { userId, uuid, email, role }, ttlSeconds) {
  const nowSeconds = Math.floor(Date.now() / 1000);

  return jwt.sign(
    {
      user_id: userId,
      uuid,
      email,
      role: role ?? '',
      iat: nowSeconds,
      nbf: nowSeconds,
      jti: crypto.randomUUID(),
    },
    secret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: ttlSeconds,
    },
  );
}

/**
 * Verifikasi JWT; menolak algoritma selain HS256.
 */
export function parseAccessToken(secret, token) {
  const decoded = jwt.verify(token, secret, { algorithms: [JWT_ALGORITHM] });

  return {
    userId: Number(decoded.user_id),
    uuid: decoded.uuid,
    email: decoded.email,
    role: decoded.role ?? '',
  };
}

/**
 * Refresh token opaque: 32 byte acak → hex 64 karakter,
 * beserta hash SHA-256 dan UUID baru untuk disimpan di database.
 */
export function generateRefreshToken() {
  const raw = crypto.randomBytes(32);
  const token = raw.toString('hex');

  return {
    uuid: crypto.randomUUID(),
    token,
    hash: hashRefreshToken(token),
  };
}

export function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(String(token ?? '')).digest('hex');
}

/**
 * OTP 6 digit numerik dengan CSPRNG (crypto.randomInt(0, 10) per digit).
 */
export function generateOtpCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += String(crypto.randomInt(0, 10));
  }
  return code;
}

export default {
  JWT_ALGORITHM,
  TokenError,
  generateAccessToken,
  parseAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  generateOtpCode,
};
