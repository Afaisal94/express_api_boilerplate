import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';

/**
 * Cari file .env dari process.cwd() lalu naik ke direktori induk
 * sampai menemukan package.json (padanan pencarian go.mod pada acuan).
 */
function findProjectRoot(startDir) {
  let dir = path.resolve(startDir);

  for (;;) {
    if (fs.existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }

    const parent = path.dirname(dir);
    if (parent === dir) {
      return path.resolve(startDir);
    }

    dir = parent;
  }
}

export const projectRoot = findProjectRoot(process.cwd());

dotenv.config({ path: path.join(projectRoot, '.env') });

if (!process.env.TZ) {
  process.env.TZ = 'Asia/Jakarta';
}

function firstNonEmpty(...candidates) {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) continue;
    const value = String(candidate).trim();
    if (value !== '') return value;
  }
  return '';
}

/**
 * APP_PORT boleh diawali ':' (mis. ":3000"), harus dinormalisasi.
 */
function normalizePort(raw, fallback) {
  const value = String(raw ?? '').trim().replace(/^:+/, '');
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function positiveInt(raw, fallback) {
  const parsed = Number.parseInt(String(raw ?? '').trim(), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function positiveNumber(raw, fallback) {
  const parsed = Number.parseFloat(String(raw ?? '').trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const appEnv = firstNonEmpty(process.env.APP_ENV, process.env.GIN_MODE, 'development');

const config = {
  appEnv,
  isProduction: appEnv === 'production',
  appName: firstNonEmpty(process.env.APP_NAME, 'First App'),
  appPort: normalizePort(firstNonEmpty(process.env.APP_PORT, process.env.PORT), 3000),
  logLevel: firstNonEmpty(process.env.LOG_LEVEL, appEnv === 'production' ? 'info' : 'debug'),

  db: {
    host: firstNonEmpty(process.env.DB_HOST, process.env.POSTGRES_HOST, '127.0.0.1'),
    port: positiveInt(firstNonEmpty(process.env.DB_PORT, process.env.POSTGRES_PORT), 5432),
    user: firstNonEmpty(process.env.DB_USER, process.env.POSTGRES_USER, 'postgres'),
    password: firstNonEmpty(process.env.DB_PASSWORD, process.env.DB_PASS, process.env.POSTGRES_PASSWORD),
    name: firstNonEmpty(process.env.DB_NAME, process.env.POSTGRES_DB, 'db_go_api'),
    sslmode: firstNonEmpty(process.env.DB_SSLMODE, 'disable'),
    poolMax: positiveInt(process.env.DB_POOL_MAX, 10),
    idleTimeoutMs: positiveInt(process.env.DB_IDLE_TIMEOUT_MS, 30_000),
    connectTimeoutMs: positiveInt(process.env.DB_CONNECT_TIMEOUT_MS, 5_000),
  },

  redis: {
    host: firstNonEmpty(process.env.REDIS_HOST, 'localhost'),
    port: positiveInt(process.env.REDIS_PORT, 6379),
    password: firstNonEmpty(process.env.REDIS_PASSWORD),
    connectTimeoutMs: positiveInt(process.env.REDIS_CONNECT_TIMEOUT_MS, 5_000),
  },

  jwt: {
    secret: firstNonEmpty(process.env.JWT_SECRET, 'change-me-in-production'),
    accessTtlMinutes: positiveNumber(process.env.JWT_ACCESS_TTL_MINUTES, 15),
  },

  refreshToken: {
    ttlDays: positiveNumber(process.env.REFRESH_TOKEN_TTL_DAYS, 30),
  },

  otp: {
    expireMinutes: positiveNumber(process.env.OTP_EXPIRE_MINUTES, 15),
    maxAttempts: positiveInt(process.env.OTP_MAX_ATTEMPTS, 5),
  },

  mail: {
    from: firstNonEmpty(process.env.SMTP_FROM, process.env.MAIL_FROM, 'noreply@firstapp.local'),
    brevoApiKey: firstNonEmpty(process.env.BREVO_API_KEY),
    brevoApiUrl: firstNonEmpty(process.env.BREVO_API_URL, 'https://api.brevo.com/v3/smtp/email'),
    timeoutMs: positiveInt(process.env.MAIL_TIMEOUT_MS, 15_000),
  },

  rateLimit: {
    rps: positiveNumber(process.env.RATE_LIMIT_RPS, 5),
    burst: positiveInt(process.env.RATE_LIMIT_BURST, 10),
  },
};

/**
 * DSN PostgreSQL — menyertakan TimeZone=Asia/Jakarta agar konsisten dengan acuan.
 */
export function buildPostgresDsn() {
  const { host, port, user, password, name, sslmode } = config.db;
  const credentials = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;

  return `postgres://${credentials}@${host}:${port}/${encodeURIComponent(name)}?sslmode=${sslmode}&TimeZone=Asia%2FJakarta`;
}

export const JWT_SECRET_FORBIDDEN = ['change-me-in-production', 'secret', ''];

/**
 * Validasi fail-fast. Mengembalikan array pesan error (kosong bila valid).
 */
export function collectConfigErrors(cfg = config) {
  const errors = [];

  const secret = cfg.jwt.secret ?? '';
  if (JWT_SECRET_FORBIDDEN.includes(secret) || secret.length < 32) {
    errors.push(
      'JWT_SECRET tidak boleh kosong, default, atau kurang dari 32 karakter — set nilai acak yang kuat di .env',
    );
  }

  if (cfg.appEnv === 'production' && cfg.db.sslmode === 'disable') {
    errors.push("DB_SSLMODE=disable tidak diizinkan di production — gunakan 'require' atau 'verify-full'");
  }

  return errors;
}

export function validateConfig(cfg = config) {
  const errors = collectConfigErrors(cfg);
  if (errors.length > 0) {
    throw new ConfigError(errors);
  }
  return cfg;
}

export class ConfigError extends Error {
  constructor(errors) {
    super(errors.join('; '));
    this.name = 'ConfigError';
    this.errors = errors;
  }
}

export default config;
