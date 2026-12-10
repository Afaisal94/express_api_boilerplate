import config from '../config/index.js';
import { parseAccessToken, TokenError } from '../utils/token.js';
import { Unauthorized } from '../utils/response.js';

const MISSING_HEADER_MESSAGE = 'Missing authorization header';
const INVALID_FORMAT_MESSAGE = 'Invalid authorization header format. Use Bearer <token>';
const INVALID_TOKEN_MESSAGE = 'Invalid or expired access token';

/**
 * Middleware autentikasi Bearer.
 * Identitas token diteruskan sebagai req.auth = { userId, uuid, email, role }.
 */
export function createAuthMiddleware({ secret = config.jwt.secret, parseToken = parseAccessToken } = {}) {
  return function authenticate(req, res, next) {
    const header = req.get('authorization') ?? '';

    if (header === '') {
      Unauthorized(res, MISSING_HEADER_MESSAGE);
      return;
    }

    // Padanan strings.SplitN(header, " ", 2).
    const separator = header.indexOf(' ');
    const scheme = separator === -1 ? header : header.slice(0, separator);
    const rawToken = separator === -1 ? '' : header.slice(separator + 1).trim();

    if (separator === -1 || scheme.toLowerCase() !== 'bearer' || rawToken === '') {
      Unauthorized(res, INVALID_FORMAT_MESSAGE);
      return;
    }

    let claims;
    try {
      claims = parseToken(secret, rawToken);
    } catch (error) {
      if (!(error instanceof TokenError) && error?.name !== 'TokenExpiredError' && error?.name !== 'JsonWebTokenError') {
        throw error;
      }
      Unauthorized(res, INVALID_TOKEN_MESSAGE);
      return;
    }

    req.auth = {
      userId: claims.userId,
      uuid: claims.uuid,
      email: claims.email,
      role: claims.role,
    };
    res.locals.userId = claims.userId;

    next();
  };
}

export default createAuthMiddleware;
