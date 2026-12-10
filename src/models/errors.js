/**
 * Domain error untuk lapisan model/domain.
 * Tidak mengimpor Express maupun driver database.
 */
export class DomainError extends Error {
  constructor(code, message) {
    super(message ?? code);
    this.name = 'DomainError';
    this.code = code;
  }
}

function domain(code, message) {
  const error = new DomainError(code, message);
  return error;
}

export const ErrorCodes = Object.freeze({
  UserNotFound: 'USER_NOT_FOUND',
  EmailAlreadyExists: 'EMAIL_ALREADY_EXISTS',
  PhoneAlreadyExists: 'PHONE_ALREADY_EXISTS',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  UserInactive: 'USER_INACTIVE',
  EmailNotVerified: 'EMAIL_NOT_VERIFIED',
  EmailAlreadyVerified: 'EMAIL_ALREADY_VERIFIED',
  OTPNotFound: 'OTP_NOT_FOUND',
  OTPExpired: 'OTP_EXPIRED',
  OTPMaxAttempt: 'OTP_MAX_ATTEMPT',
  OTPInvalid: 'OTP_INVALID',
  RefreshTokenNotFound: 'REFRESH_TOKEN_NOT_FOUND',
  RefreshTokenRevoked: 'REFRESH_TOKEN_REVOKED',
  RefreshTokenExpired: 'REFRESH_TOKEN_EXPIRED',
  RoleNotFound: 'ROLE_NOT_FOUND',
  CategoryNotFound: 'CATEGORY_NOT_FOUND',
  PostNotFound: 'POST_NOT_FOUND',
  PasswordMismatch: 'PASSWORD_MISMATCH',
  ValidationFailed: 'VALIDATION_FAILED',
  ConfigurationError: 'CONFIGURATION_ERROR',
});

export const ErrUserNotFound = domain(ErrorCodes.UserNotFound, 'user not found');
export const ErrEmailAlreadyExists = domain(ErrorCodes.EmailAlreadyExists, 'email already registered');
export const ErrPhoneAlreadyExists = domain(ErrorCodes.PhoneAlreadyExists, 'phone number already registered');
export const ErrInvalidCredentials = domain(ErrorCodes.InvalidCredentials, 'invalid email or password');
export const ErrUserInactive = domain(ErrorCodes.UserInactive, 'user account is inactive');
export const ErrEmailNotVerified = domain(ErrorCodes.EmailNotVerified, 'email not verified');
export const ErrEmailAlreadyVerified = domain(ErrorCodes.EmailAlreadyVerified, 'email already verified');
export const ErrOTPNotFound = domain(ErrorCodes.OTPNotFound, 'otp not found');
export const ErrOTPExpired = domain(ErrorCodes.OTPExpired, 'otp expired');
export const ErrOTPMaxAttempt = domain(ErrorCodes.OTPMaxAttempt, 'maximum otp attempts exceeded');
export const ErrOTPInvalid = domain(ErrorCodes.OTPInvalid, 'invalid otp code');
export const ErrRefreshTokenNotFound = domain(ErrorCodes.RefreshTokenNotFound, 'refresh token not found');
export const ErrRefreshTokenRevoked = domain(ErrorCodes.RefreshTokenRevoked, 'refresh token revoked');
export const ErrRefreshTokenExpired = domain(ErrorCodes.RefreshTokenExpired, 'refresh token expired');
export const ErrRoleNotFound = domain(ErrorCodes.RoleNotFound, 'role not found');
export const ErrCategoryNotFound = domain(ErrorCodes.CategoryNotFound, 'category not found');
export const ErrPostNotFound = domain(ErrorCodes.PostNotFound, 'post not found');
export const ErrPasswordMismatch = domain(ErrorCodes.PasswordMismatch, 'password and confirm password do not match');

export function isDomainError(error) {
  return error instanceof DomainError;
}

export function hasCode(error, code) {
  return error instanceof DomainError && error.code === code;
}

export function newDomainError(code, message) {
  return domain(code, message);
}

export default {
  DomainError,
  ErrorCodes,
  isDomainError,
  hasCode,
  newDomainError,
  ErrUserNotFound,
  ErrEmailAlreadyExists,
  ErrPhoneAlreadyExists,
  ErrInvalidCredentials,
  ErrUserInactive,
  ErrEmailNotVerified,
  ErrEmailAlreadyVerified,
  ErrOTPNotFound,
  ErrOTPExpired,
  ErrOTPMaxAttempt,
  ErrOTPInvalid,
  ErrRefreshTokenNotFound,
  ErrRefreshTokenRevoked,
  ErrRefreshTokenExpired,
  ErrRoleNotFound,
  ErrCategoryNotFound,
  ErrPostNotFound,
  ErrPasswordMismatch,
};
