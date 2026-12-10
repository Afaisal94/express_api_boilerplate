import pinoHttp from 'pino-http';
import logger from '../utils/logger.js';

const HEALTH_PATHS = new Set(['/health']);

/**
 * Request logger pino-http.
 * Field wajib: method, path, status, duration_ms, ip.
 * Header Authorization dan body sensitif sudah diredaksi pada konfigurasi logger.
 */
export function createRequestLogger({ quietPaths = HEALTH_PATHS } = {}) {
  return pinoHttp({
    logger,
    quietReqLogger: true,
    autoLogging: {
      ignore: (req) => quietPaths.has((req.url ?? '').split('?')[0]),
    },
    customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
    customAttributeKeys: { responseTime: 'duration_ms' },
    customProps: (req, res) => ({
      method: req.method,
      path: (req.originalUrl ?? req.url ?? '').split('?')[0],
      status: res.statusCode,
      ip: req.ip ?? req.socket?.remoteAddress ?? '',
      userId: req.auth?.userId,
    }),
    serializers: {
      req: () => undefined,
      res: () => undefined,
    },
  });
}

export default createRequestLogger;
