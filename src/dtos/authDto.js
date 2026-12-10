import { z } from 'zod';
import { goString } from '../utils/validator.js';

const EMAIL_RULES = { required: true, email: true, max: 255 };
const PASSWORD_RULES = { required: true, min: 8, max: 100 };

/**
 * eqfield=Password pada acuan dilakukan di superRefine agar bisa
 * membandingkan dengan field `password` yang sudah tervalidasi.
 */
const CONFIRM_PASSWORD_RULES = { required: true };

const confirmPasswordIssue = () => ({
  code: z.ZodIssueCode.custom,
  message: 'Must match Password field',
  params: { goField: 'ConfirmPassword', tag: 'eqfield', param: 'Password' },
});

function withConfirmPassword(schema) {
  return schema.superRefine((data, ctx) => {
    if (data.confirm_password !== data.password) ctx.addIssue(confirmPasswordIssue());
  });
}

/**
 * RegisterRequest — Name req 2-100, Email req email max 255, Phone req 10-15,
 * Password req 8-100, ConfirmPassword req eqfield=Password.
 */
export const registerSchema = withConfirmPassword(
  z.object({
    name: goString('Name', { required: true, min: 2, max: 100 }),
    email: goString('Email', EMAIL_RULES),
    phone: goString('Phone', { required: true, min: 10, max: 15 }),
    password: goString('Password', PASSWORD_RULES),
    confirm_password: goString('ConfirmPassword', CONFIRM_PASSWORD_RULES),
  }),
);

export const loginSchema = z.object({
  email: goString('Email', EMAIL_RULES),
  password: goString('Password', PASSWORD_RULES),
});

export const refreshSchema = z.object({
  refresh_token: goString('RefreshToken', { required: true }),
});

export const logoutSchema = refreshSchema;

export const verifyEmailSchema = z.object({
  email: goString('Email', EMAIL_RULES),
  otp: goString('OTP', { required: true, len: 6 }),
});

export const resendOtpSchema = z.object({
  email: goString('Email', EMAIL_RULES),
});

export const forgotPasswordSchema = z.object({
  email: goString('Email', EMAIL_RULES),
});

export const resetPasswordSchema = withConfirmPassword(
  z.object({
    email: goString('Email', EMAIL_RULES),
    otp: goString('OTP', { required: true, len: 6 }),
    password: goString('Password', PASSWORD_RULES),
    confirm_password: goString('ConfirmPassword', CONFIRM_PASSWORD_RULES),
  }),
);

/**
 * RegisterResponse {id, uuid, name, email, phone}
 */
export function registerResponse(user) {
  return {
    id: user.id,
    uuid: user.uuid,
    name: user.name,
    email: user.email,
    phone: user.phone,
  };
}

/**
 * LoginResponse {access_token, refresh_token, expires_in, token_type, user}
 */
export function loginResponse(result) {
  return {
    access_token: result.accessToken,
    refresh_token: result.refreshToken,
    expires_in: result.expiresIn,
    token_type: 'Bearer',
    user: registerResponse(result.user),
  };
}

export default {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  verifyEmailSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  registerResponse,
  loginResponse,
};
