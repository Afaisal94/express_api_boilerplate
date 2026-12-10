import { z } from 'zod';

/**
 * Pemetaan tag validator acuan (go-playground) ke pesan yang ramah.
 * Modul ini murni — tidak mengimpor Express.
 */
export const VALIDATION_MESSAGES = Object.freeze({
  required: 'This field is required',
  email: 'Must be a valid email address',
});

export function messageForTag(tag, param) {
  switch (tag) {
    case 'required':
      return 'This field is required';
    case 'min':
      return `Should be at least ${param} characters`;
    case 'max':
      return `Should be at most ${param} characters`;
    case 'email':
      return 'Must be a valid email address';
    case 'oneof':
      return `Must be one of: ${param}`;
    case 'eqfield':
      return `Must match ${param} field`;
    default:
      return `Validation failed on '${tag}'`;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function addIssue(ctx, goField, tag, param) {
  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    message: messageForTag(tag, param),
    params: { goField, tag, param },
  });
}

/**
 * Field string dengan aturan berurutan seperti tag go-playground:
 * berhenti pada kegagalan pertama per field.
 * Nilai yang hilang/null dianggap string kosong (perilaku json.Unmarshal ke string).
 *
 * @param {string} goField nama field struct Go (mis. "ConfirmPassword")
 * @param {{required?: boolean, min?: number, max?: number, email?: boolean, len?: number, oneof?: string[], eqfield?: {value: () => unknown, name: string}}} rules
 */
export function goString(goField, rules = {}) {
  return z.preprocess(
    (value) => (value === undefined || value === null ? '' : value),
    z.string().superRefine((value, ctx) => {
      if (rules.required && value === '') {
        addIssue(ctx, goField, 'required');
        return;
      }

      if (value === '') {
        return;
      }

      // Urutan mengikuti urutan tag binding pada DTO acuan
      // (mis. `required,email,max=255` pada Email).
      if (rules.email && !EMAIL_PATTERN.test(value)) {
        addIssue(ctx, goField, 'email');
        return;
      }

      const length = Array.from(value).length;

      if (rules.min !== undefined && length < rules.min) {
        addIssue(ctx, goField, 'min', String(rules.min));
        return;
      }

      if (rules.max !== undefined && length > rules.max) {
        addIssue(ctx, goField, 'max', String(rules.max));
        return;
      }

      if (rules.len !== undefined && length !== rules.len) {
        addIssue(ctx, goField, 'len', String(rules.len));
        return;
      }

      if (rules.oneof && !rules.oneof.includes(value)) {
        addIssue(ctx, goField, 'oneof', rules.oneof.join(' '));
        return;
      }

      if (rules.eqfield && value !== rules.eqfield.value()) {
        addIssue(ctx, goField, 'eqfield', rules.eqfield.name);
      }
    }),
  );
}

/**
 * Field bilangan bulat dengan aturan required + gt, meniru binding uint pada acuan.
 * Nilai hilang/null dianggap 0 (perilaku json.Unmarshal ke uint).
 */
export function goUint(goField, rules = {}) {
  return z.preprocess(
    (value) => (value === undefined || value === null ? 0 : value),
    z.number().int().superRefine((value, ctx) => {
      if (value < 0 || !Number.isSafeInteger(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Invalid integer',
          params: { goField, typeError: true },
        });
        return;
      }

      if (rules.required && value === 0) {
        addIssue(ctx, goField, 'required');
        return;
      }

      if (rules.gt !== undefined && !(value > rules.gt)) {
        addIssue(ctx, goField, 'gt', String(rules.gt));
      }
    }),
  );
}

/**
 * Ubah ZodError menjadi [{field, message}] memakai nama field struct Go.
 */
export function formatZodError(error) {
  if (!error || !Array.isArray(error.issues)) return [];

  return error.issues.map((issue) => ({
    field: issue.params?.goField ?? issue.path?.[0] ?? '',
    message: issue.message,
  }));
}

export function isTypeIssue(issue) {
  return issue?.code === 'invalid_type';
}

/**
 * Hasil parse body: { ok, data, errors } atau { ok:false, typeErrors:true }.
 * Body dengan tipe primitive yang salah diterjemahkan sebagai
 * "Invalid request body" (padanan kegagalan json.Unmarshal pada acuan).
 */
export function parseWithSchema(schema, body) {
  const result = schema.safeParse(body ?? {});

  if (result.success) {
    return { ok: true, data: result.data };
  }

  const typeIssue = result.error.issues.find((issue) => isTypeIssue(issue) || issue.params?.typeError);

  if (typeIssue) {
    return {
      ok: false,
      typeError: true,
      error: `${typeIssue.path.join('.')}: ${typeIssue.message}`,
      errors: formatZodError(result.error),
    };
  }

  return { ok: false, typeError: false, errors: formatZodError(result.error) };
}

/**
 * Parse :id sebagai bilangan bulat positif.
 * ID tidak valid diperlakukan sebagai tidak ditemukan (didokumentasikan di README).
 */
export function parsePositiveInt(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export default {
  VALIDATION_MESSAGES,
  messageForTag,
  goString,
  goUint,
  formatZodError,
  parseWithSchema,
  parsePositiveInt,
};
