export const OTP_TYPES = Object.freeze({
  register: 'register',
  forgotPassword: 'forgot_password',
});

export const OTP_LENGTH = 6;

export function createOTP(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    userId: overrides.userId ?? 0,
    type: overrides.type ?? OTP_TYPES.register,
    codeHash: overrides.codeHash ?? '',
    expiresAt: overrides.expiresAt ?? null,
    verifiedAt: overrides.verifiedAt ?? null,
    attempts: overrides.attempts ?? 0,
    createdAt: overrides.createdAt ?? null,
  };
}

export function otpFromRow(row) {
  if (!row) return null;
  return createOTP({
    id: row.id,
    userId: row.user_id,
    type: row.type,
    codeHash: row.code_hash,
    expiresAt: row.expires_at ?? null,
    verifiedAt: row.verified_at ?? null,
    attempts: row.attempts ?? 0,
    createdAt: row.created_at ?? null,
  });
}

export function isExpired(otp, now = new Date()) {
  if (!otp || !otp.expiresAt) return true;
  return new Date(otp.expiresAt).getTime() <= now.getTime();
}

export default { OTP_TYPES, OTP_LENGTH, createOTP, otpFromRow, isExpired };
