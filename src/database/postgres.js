import pg from 'pg';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const { Pool, types } = pg;

// PostgreSQL TIMESTAMP has no offset; interpret it in the Go DSN's Jakarta timezone.
types.setTypeParser(1114, (value) => (value === null ? null : new Date(`${value.replace(' ', 'T')}+07:00`)));

function sslOptionsForMode(sslmode) {
  switch (sslmode) {
    case 'disable':
      return false;
    case 'require':
      return { rejectUnauthorized: false };
    case 'verify-ca':
      return { rejectUnauthorized: true, checkServerIdentity: () => undefined };
    case 'verify-full':
      return { rejectUnauthorized: true };
    default:
      throw new Error(`Unsupported DB_SSLMODE: ${sslmode}`);
  }
}

export function buildPoolOptions(overrides = {}, cfg = config) {
  return {
    host: cfg.db.host,
    port: cfg.db.port,
    user: cfg.db.user,
    password: cfg.db.password,
    database: cfg.db.name,
    max: cfg.db.poolMax,
    idleTimeoutMillis: cfg.db.idleTimeoutMs,
    connectionTimeoutMillis: cfg.db.connectTimeoutMs,
    ssl: sslOptionsForMode(cfg.db.sslmode),
    options: '-c TimeZone=Asia/Jakarta',
    application_name: 'express-api-boilerplate',
    ...overrides,
  };
}

export function createPool(overrides = {}) {
  const pool = new Pool(buildPoolOptions(overrides));

  pool.on('error', (error) => {
    logger.error({ err: error }, 'Unexpected error on idle PostgreSQL client');
  });

  return pool;
}

/**
 * Ping database dengan timeout eksplisit (padanan PingContext 5 detik).
 */
export async function pingPool(pool, timeoutMs = config.db.connectTimeoutMs) {
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('database ping timeout')), timeoutMs);
    });
    await Promise.race([pool.query('SELECT 1'), timeout]);
    return true;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default createPool;
