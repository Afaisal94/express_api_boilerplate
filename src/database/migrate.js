import { pathToFileURL } from 'node:url';
import logger from '../utils/logger.js';

/**
 * DDL idempoten — wajib identik dengan acuan (PRD bagian 9.2).
 * Dijalankan dalam satu transaksi saat startup dan via `npm run migrate`.
 */
export const MIGRATION_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS roles (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(50) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,

  `INSERT INTO roles (name) VALUES ('admin'), ('user') ON CONFLICT (name) DO NOTHING`,

  `CREATE TABLE IF NOT EXISTS users (
    id                SERIAL PRIMARY KEY,
    uuid              VARCHAR(36) NOT NULL UNIQUE,
    name              VARCHAR(100) NOT NULL,
    email             VARCHAR(255) NOT NULL UNIQUE,
    phone             VARCHAR(15) NOT NULL UNIQUE,
    password_hash     VARCHAR(255) NOT NULL,
    role_id           INTEGER NOT NULL REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    is_active         BOOLEAN NOT NULL DEFAULT true,
    email_verified_at TIMESTAMP,
    last_login_at     TIMESTAMP,
    created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at        TIMESTAMP
  )`,

  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)`,
  `CREATE INDEX IF NOT EXISTS idx_users_uuid ON users(uuid)`,
  `CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON users(deleted_at)`,

  `CREATE TABLE IF NOT EXISTS otps (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
    type        VARCHAR(20) NOT NULL,
    code_hash   VARCHAR(255) NOT NULL,
    expires_at  TIMESTAMP NOT NULL,
    verified_at TIMESTAMP,
    attempts    INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
  )`,

  `CREATE INDEX IF NOT EXISTS idx_otps_user_id_type ON otps(user_id, type)`,

  `CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         SERIAL PRIMARY KEY,
    uuid       VARCHAR(36) NOT NULL UNIQUE,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,

  `CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens(token_hash)`,

  `CREATE TABLE IF NOT EXISTS categories (
    id         SERIAL PRIMARY KEY,
    category   VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP
  )`,

  `CREATE INDEX IF NOT EXISTS idx_categories_deleted_at ON categories(deleted_at)`,

  `CREATE TABLE IF NOT EXISTS posts (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    content     TEXT NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
  )`,

  `CREATE INDEX IF NOT EXISTS idx_posts_category_id ON posts(category_id)`,
];

/**
 * Jalankan seluruh migrasi dalam satu transaksi.
 */
export async function runMigrations(pool) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const statement of MIGRATION_STATEMENTS) {
      await client.query(statement);
    }

    await client.query('COMMIT');
    logger.info({ statements: MIGRATION_STATEMENTS.length }, 'Database migration completed');
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      logger.error({ err: rollbackError }, 'Failed to rollback migration');
    }
    throw error;
  } finally {
    client.release();
  }
}

export default runMigrations;

// `npm run migrate` — jalankan migrasi manual lalu keluar.
const isDirectRun =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href.replace(/\/$/, '') === import.meta.url.replace(/\/$/, '');

if (isDirectRun) {
  const { default: config, validateConfig, ConfigError } = await import('../config/index.js');
  const { createPool, pingPool } = await import('./postgres.js');

  try {
    validateConfig(config);
  } catch (error) {
    if (error instanceof ConfigError) {
      for (const message of error.errors) {
        logger.error(message);
      }
      process.exit(1);
    }
    throw error;
  }

  const pool = createPool();
  try {
    await pingPool(pool);
    await runMigrations(pool);
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Migration failed');
    process.exit(1);
  } finally {
    await pool.end().catch(() => {});
  }
}
