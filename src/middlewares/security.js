import helmet from 'helmet';

/**
 * Header keamanan sesuai PRD §13.2.
 * Header bawaan helmet yang tidak diminta secara eksplisit dimatikan
 * agar respons persis sama dengan acuan.
 */
const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'self'",
});

export function createSecurityHeaders() {
  const helmetHeaders = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { 'default-src': ["'self'"] },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
    dnsPrefetchControl: false,
    frameguard: { action: 'deny' },
    hsts: { maxAge: 31_536_000, includeSubDomains: true },
    originAgentCluster: false,
    permittedCrossDomainPolicies: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xContentTypeOptions: true,
    xPoweredBy: false,
    // helmet v8 selalu mengirim "0"; nilai PRD dipasang manual di bawah.
    xXssProtection: false,
  });

  return function securityHeaders(req, res, next) {
    helmetHeaders(req, res, (error) => {
      if (error) return next(error);
      res.setHeader('X-XSS-Protection', SECURITY_HEADERS['X-XSS-Protection']);
      return next();
    });
  };
}

/**
 * Cek respons aktual terhadap daftar header wajib (dipakai unit test).
 */
export function missingSecurityHeaders(headers) {
  return Object.keys(SECURITY_HEADERS).filter(
    (name) => headers[name.toLowerCase()] !== SECURITY_HEADERS[name],
  );
}

export { SECURITY_HEADERS };

export default createSecurityHeaders;
