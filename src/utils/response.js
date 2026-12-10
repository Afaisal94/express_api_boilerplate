import logger from './logger.js';

/**
 * Response envelope standar.
 * Kunci `data`, `error`, dan `errors` dihilangkan bila kosong/null (omitempty).
 */
function buildEnvelope(success, message, extra = {}) {
  const body = { success, message };

  if (Object.prototype.hasOwnProperty.call(extra, 'data') && extra.data !== undefined && extra.data !== null) {
    body.data = extra.data;
  }

  if (extra.error) {
    body.error = String(extra.error);
  }

  if (Array.isArray(extra.errors) && extra.errors.length > 0) {
    body.errors = extra.errors;
  }

  return body;
}

export function Success(res, message, data) {
  return res.status(200).json(buildEnvelope(true, message, { data }));
}

export function Created(res, message, data) {
  return res.status(201).json(buildEnvelope(true, message, { data }));
}

export function OKWithoutData(res, message) {
  return res.status(200).json(buildEnvelope(true, message));
}

export function NotFound(res, message) {
  return res.status(404).json(buildEnvelope(false, message));
}

export function BadRequest(res, message, errors) {
  return res.status(400).json(buildEnvelope(false, message, { errors }));
}

export function BadRequestWithError(res, message, error) {
  return res.status(400).json(buildEnvelope(false, message, { error }));
}

export function Unauthorized(res, message) {
  return res.status(401).json(buildEnvelope(false, message));
}

export function Forbidden(res, message) {
  return res.status(403).json(buildEnvelope(false, message));
}

export function TokenInvalid(res, message) {
  return res.status(401).json(buildEnvelope(false, message));
}

export function TooManyRequests(res, message) {
  return res.status(429).json(buildEnvelope(false, message));
}

export function ServiceUnavailable(res, message, data) {
  return res.status(503).json(buildEnvelope(false, message, { data }));
}

export function Internal(res, message, error) {
  if (error) {
    logger.error({ err: error }, message);
  }
  return res.status(500).json(buildEnvelope(false, message, { error: error?.message }));
}

/**
 * Padanan InternalSafe pada acuan: detail internal hanya masuk log, tidak ke response.
 */
export function InternalSafe(res, message, error) {
  if (error) {
    logger.error({ err: error }, message);
  }
  return res.status(500).json(buildEnvelope(false, message));
}

const response = {
  Success,
  Created,
  OKWithoutData,
  NotFound,
  BadRequest,
  BadRequestWithError,
  Unauthorized,
  Forbidden,
  TokenInvalid,
  TooManyRequests,
  ServiceUnavailable,
  Internal,
  InternalSafe,
};

export default response;
