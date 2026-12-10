import logger from '../utils/logger.js';
import { BadRequest, BadRequestWithError, InternalSafe, NotFound } from '../utils/response.js';

const ROUTE_NOT_FOUND_MESSAGE = 'Route not found';
const INTERNAL_ERROR_MESSAGE = 'Internal server error';

/**
 * 404 handler — dipasang setelah semua route.
 */
export function notFoundHandler(req, res) {
  NotFound(res, ROUTE_NOT_FOUND_MESSAGE);
}

/**
 * Terjemahkan error parser/body ke response envelope yang sesuai.
 * Body > 1 MB (AC-28) dan JSON rusak tidak boleh membuat proses crash.
 */
function translateError(error) {
  switch (error?.type) {
    case 'entity.too.large':
      return (res) => BadRequest(res, 'Request body too large', []);
    case 'entity.parse.failed':
      return (res) => BadRequestWithError(res, 'Invalid request body', error.message);
    case 'encoding.unsupported':
    case 'charset.unsupported':
      return (res) => BadRequestWithError(res, 'Invalid request body', error.message);
    default:
      return null;
  }
}

/**
 * Error handler terpusat — harus memiliki 4 argumen agar dikenali Express.
 * Detail internal hanya masuk log, tidak pernah ke response.
 */
export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const translate = translateError(error);
  if (translate) {
    logger.warn({ err: error, path: req.originalUrl ?? req.url }, 'request tidak valid');
    translate(res);
    return;
  }

  if (error?.status === 404 || error?.statusCode === 404) {
    NotFound(res, ROUTE_NOT_FOUND_MESSAGE);
    return;
  }

  logger.error({ err: error, path: req.originalUrl ?? req.url }, 'unhandled error');
  InternalSafe(res, INTERNAL_ERROR_MESSAGE, error);
}

export default errorHandler;
