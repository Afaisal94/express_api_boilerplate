import { parseWithSchema } from '../utils/validator.js';
import { BadRequest, BadRequestWithError } from '../utils/response.js';

const JSON_MEDIA_TYPE = 'application/json';
const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

/**
 * Tolak body non-JSON pada endpoint yang memerlukan JSON (PRD §13.4).
 * Dipasang sebelum body parser agar Content-Type tak didukung tidak
 * berakhir sebagai 500 dan tidak lolos sebagai body kosong.
 */
export function requireJson() {
  return function requireJsonMiddleware(req, res, next) {
    if (!METHODS_WITH_BODY.has(req.method)) {
      next();
      return;
    }

    const header = req.headers['content-type'];
    const mediaType = (header ?? '').split(';')[0].trim().toLowerCase();

    if (mediaType !== '' && mediaType !== JSON_MEDIA_TYPE) {
      BadRequest(res, 'Invalid request body');
      return;
    }

    next();
  };
}

/**
 * Validasi body dengan skema zod lalu simpan hasil bersih di req.validated.body.
 * Kegagalan tipe (padanan json.Unmarshal) → "Invalid request body";
 * kegagalan aturan → "Validation error" beserta daftar field.
 */
export function validateBody(schema) {
  return function validateMiddleware(req, res, next) {
    const result = parseWithSchema(schema, req.body);

    if (result.ok) {
      req.validated = { ...(req.validated ?? {}), body: result.data };
      next();
      return;
    }

    if (result.typeError) {
      BadRequestWithError(res, 'Invalid request body', result.error);
      return;
    }

    BadRequest(res, 'Validation error', result.errors);
  };
}

/**
 * Ambil body hasil validasi (fallback ke req.body untuk pemakaian langsung).
 */
export function validatedBody(req) {
  return req.validated?.body ?? req.body ?? {};
}

export default validateBody;
