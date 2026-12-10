import pino from 'pino';
import config from '../config/index.js';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body.password',
  'req.body.confirm_password',
  'req.body.refresh_token',
  'req.body.otp',
  'password',
  'confirm_password',
  'password_hash',
  'code_hash',
  'token_hash',
  'refresh_token',
  'otp',
  'access_token',
  '*.password',
  '*.confirm_password',
  '*.refresh_token',
  '*.otp',
];

const transport = config.isProduction
  ? undefined
  : {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
    };

const logger = pino({
  level: config.logLevel,
  redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(transport ? { transport } : {}),
});

export default logger;
