import { ErrorCodes, hasCode } from '../models/errors.js';
import { isPasswordMismatch } from '../services/authService.js';
import { loginResponse, registerResponse } from '../dtos/authDto.js';
import { validatedBody } from '../middlewares/validate.js';
import logger from '../utils/logger.js';
import { BadRequest, Created, Forbidden, InternalSafe, NotFound, OKWithoutData, Success, Unauthorized } from '../utils/response.js';

const MESSAGES = Object.freeze({
  registerCreated: 'User registered successfully. Please check your email for OTP verification code.',
  emailAlreadyRegistered: 'Email already registered',
  phoneAlreadyRegistered: 'Phone number already registered',
  passwordMismatch: 'Password and confirm password do not match',
  registerFailed: 'Failed to register user',

  emailVerified: 'Email verified successfully. You can now login.',
  emailAlreadyVerified: 'Email already verified',
  invalidOtp: 'Invalid OTP code',
  otpExpired: 'OTP has expired. Please request a new one',
  otpMaxAttempt: 'Maximum OTP attempts exceeded. Please request a new one',
  otpNotFound: 'OTP not found. Please request a new one',
  userNotFound: 'User not found',
  verifyFailed: 'Failed to verify email',

  otpSent: 'OTP sent successfully. Please check your email.',
  resendFailed: 'Failed to resend OTP',

  loginSuccess: 'Login successfully',
  invalidCredentials: 'Invalid email or password',
  emailNotVerified: 'Email not verified. Please verify your email with OTP first',
  userInactive: 'User account is inactive',
  loginFailed: 'Failed to login',

  refreshSuccess: 'Token refreshed successfully',
  invalidRefreshToken: 'Invalid or expired refresh token',
  refreshFailed: 'Failed to refresh token',

  logoutSuccess: 'Logged out successfully',
  logoutInvalidToken: 'Invalid refresh token',
  logoutFailed: 'Failed to logout',

  forgotPasswordAccepted: 'If the email is registered, a password reset OTP has been sent to your email.',

  passwordReset: 'Password reset successfully. Please login with your new password.',
  resetPasswordFailed: 'Failed to reset password',
});

/**
 * AuthController — hanya menerjemahkan domain error menjadi response.
 * Semua business logic berada di authService.
 */
export function createAuthController({ authService }) {
  return {
    async register(req, res) {
      const body = validatedBody(req);

      try {
        const user = await authService.register({
          name: body.name,
          email: body.email,
          phone: body.phone,
          password: body.password,
          confirmPassword: body.confirm_password,
        });

        Created(res, MESSAGES.registerCreated, registerResponse(user));
      } catch (error) {
        if (hasCode(error, ErrorCodes.EmailAlreadyExists)) {
          BadRequest(res, MESSAGES.emailAlreadyRegistered);
          return;
        }
        if (hasCode(error, ErrorCodes.PhoneAlreadyExists)) {
          BadRequest(res, MESSAGES.phoneAlreadyRegistered);
          return;
        }
        if (isPasswordMismatch(error)) {
          BadRequest(res, MESSAGES.passwordMismatch);
          return;
        }
        logger.error({ err: error }, 'Register failed');
        InternalSafe(res, MESSAGES.registerFailed);
      }
    },

    async verifyEmail(req, res) {
      const body = validatedBody(req);

      try {
        const user = await authService.verifyEmail({ email: body.email, otp: body.otp });
        Success(res, MESSAGES.emailVerified, registerResponse(user));
      } catch (error) {
        switch (otpErrorKey(error)) {
          case 'emailAlreadyVerified':
            BadRequest(res, MESSAGES.emailAlreadyVerified);
            return;
          case 'invalidOtp':
            BadRequest(res, MESSAGES.invalidOtp);
            return;
          case 'otpExpired':
            BadRequest(res, MESSAGES.otpExpired);
            return;
          case 'otpMaxAttempt':
            BadRequest(res, MESSAGES.otpMaxAttempt);
            return;
          case 'otpNotFound':
            BadRequest(res, MESSAGES.otpNotFound);
            return;
          case 'userNotFound':
            NotFound(res, MESSAGES.userNotFound);
            return;
          default:
            logger.error({ err: error }, 'VerifyEmail failed');
            InternalSafe(res, MESSAGES.verifyFailed);
        }
      }
    },

    async resendOtp(req, res) {
      const body = validatedBody(req);

      try {
        await authService.resendOtp(body.email);
        OKWithoutData(res, MESSAGES.otpSent);
      } catch (error) {
        if (hasCode(error, ErrorCodes.EmailAlreadyVerified)) {
          BadRequest(res, MESSAGES.emailAlreadyVerified);
          return;
        }
        if (hasCode(error, ErrorCodes.UserNotFound)) {
          NotFound(res, MESSAGES.userNotFound);
          return;
        }
        logger.error({ err: error }, 'ResendOTP failed');
        InternalSafe(res, MESSAGES.resendFailed);
      }
    },

    async login(req, res) {
      const body = validatedBody(req);

      try {
        const result = await authService.login({ email: body.email, password: body.password });
        Success(res, MESSAGES.loginSuccess, loginResponse(result));
      } catch (error) {
        if (hasCode(error, ErrorCodes.InvalidCredentials)) {
          Unauthorized(res, MESSAGES.invalidCredentials);
          return;
        }
        if (hasCode(error, ErrorCodes.EmailNotVerified)) {
          Forbidden(res, MESSAGES.emailNotVerified);
          return;
        }
        if (hasCode(error, ErrorCodes.UserInactive)) {
          Forbidden(res, MESSAGES.userInactive);
          return;
        }
        logger.error({ err: error }, 'Login failed');
        InternalSafe(res, MESSAGES.loginFailed);
      }
    },

    async refresh(req, res) {
      const body = validatedBody(req);

      try {
        const result = await authService.refresh({ refreshToken: body.refresh_token });
        Success(res, MESSAGES.refreshSuccess, loginResponse(result));
      } catch (error) {
        if (
          hasCode(error, ErrorCodes.RefreshTokenNotFound) ||
          hasCode(error, ErrorCodes.RefreshTokenRevoked) ||
          hasCode(error, ErrorCodes.RefreshTokenExpired) ||
          hasCode(error, ErrorCodes.UserNotFound)
        ) {
          Unauthorized(res, MESSAGES.invalidRefreshToken);
          return;
        }
        if (hasCode(error, ErrorCodes.UserInactive)) {
          Forbidden(res, MESSAGES.userInactive);
          return;
        }
        logger.error({ err: error }, 'Refresh failed');
        InternalSafe(res, MESSAGES.refreshFailed);
      }
    },

    async logout(req, res) {
      const body = validatedBody(req);

      try {
        await authService.logout(body.refresh_token);
        OKWithoutData(res, MESSAGES.logoutSuccess);
      } catch (error) {
        if (hasCode(error, ErrorCodes.RefreshTokenNotFound)) {
          BadRequest(res, MESSAGES.logoutInvalidToken);
          return;
        }
        logger.error({ err: error }, 'Logout failed');
        InternalSafe(res, MESSAGES.logoutFailed);
      }
    },

    async forgotPassword(req, res) {
      const body = validatedBody(req);

      // Kegagalan diabaikan sepenuhnya untuk mencegah enumeration.
      await authService.forgotPassword(body.email);

      OKWithoutData(res, MESSAGES.forgotPasswordAccepted);
    },

    async resetPassword(req, res) {
      const body = validatedBody(req);

      try {
        await authService.resetPassword({
          email: body.email,
          otp: body.otp,
          password: body.password,
          confirmPassword: body.confirm_password,
        });
        OKWithoutData(res, MESSAGES.passwordReset);
      } catch (error) {
        switch (otpErrorKey(error)) {
          case 'invalidOtp':
            BadRequest(res, MESSAGES.invalidOtp);
            return;
          case 'otpExpired':
            BadRequest(res, MESSAGES.otpExpired);
            return;
          case 'otpMaxAttempt':
            BadRequest(res, MESSAGES.otpMaxAttempt);
            return;
          case 'otpNotFound':
            BadRequest(res, MESSAGES.otpNotFound);
            return;
          case 'userNotFound':
            NotFound(res, MESSAGES.userNotFound);
            return;
          default:
            if (isPasswordMismatch(error)) {
              BadRequest(res, MESSAGES.passwordMismatch);
              return;
            }
            logger.error({ err: error }, 'ResetPassword failed');
            InternalSafe(res, MESSAGES.resetPasswordFailed);
        }
      }
    },
  };
}

/**
 * Pemetaan kode domain OTP/user ke kunci pesan controller.
 */
function otpErrorKey(error) {
  if (hasCode(error, ErrorCodes.EmailAlreadyVerified)) return 'emailAlreadyVerified';
  if (hasCode(error, ErrorCodes.OTPInvalid)) return 'invalidOtp';
  if (hasCode(error, ErrorCodes.OTPExpired)) return 'otpExpired';
  if (hasCode(error, ErrorCodes.OTPMaxAttempt)) return 'otpMaxAttempt';
  if (hasCode(error, ErrorCodes.OTPNotFound)) return 'otpNotFound';
  if (hasCode(error, ErrorCodes.UserNotFound)) return 'userNotFound';
  return null;
}

export { MESSAGES as AUTH_MESSAGES };

export default createAuthController;
