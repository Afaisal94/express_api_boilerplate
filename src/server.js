import process from 'node:process';
import { createApp, startServer } from './app.js';
import config, { ConfigError, validateConfig } from './config/index.js';
import { createPool, pingPool } from './database/postgres.js';
import { runMigrations } from './database/migrate.js';
import { connectRedis, createRedisClient, pingRedis } from './database/redis.js';
import { createMailer } from './mailer/index.js';
import logger from './utils/logger.js';

async function main() {
  // 1. Validasi konfigurasi fail-fast sebelum menyentuh dependency eksternal.
  try {
    validateConfig(config);
  } catch (error) {
    if (error instanceof ConfigError) {
      for (const message of error.errors) logger.fatal(message);
      process.exit(1);
    }
    throw error;
  }

  // 2. PostgreSQL: buat pool, ping, lalu jalankan migrasi otomatis.
  const pool = createPool();
  try {
    await pingPool(pool);
    logger.info('database terhubung');
  } catch (error) {
    logger.fatal({ err: error }, 'gagal terhubung ke database');
    await pool.end().catch(() => {});
    process.exit(1);
  }

  try {
    await runMigrations(pool);
    logger.info('migrasi selesai');
  } catch (error) {
    logger.fatal({ err: error }, 'gagal menjalankan migrasi');
    await pool.end().catch(() => {});
    process.exit(1);
  }

  // 3. Redis: wajib hidup (fail-fast, sama seperti acuan).
  const redisClient = createRedisClient();
  try {
    await connectRedis(redisClient);
    const pong = await pingRedis(redisClient);
    if (!pong) throw new Error('redis ping gagal');
    logger.info('redis terhubung');
  } catch (error) {
    logger.fatal({ err: error }, 'gagal terhubung ke redis');
    await redisClient.quit().catch(() => {});
    await pool.end().catch(() => {});
    process.exit(1);
  }

  // 4. Log konfigurasi mailer tanpa pernah membocorkan nilai API key.
  logger.info(
    { from: config.mail.from, api_key_set: config.mail.brevoApiKey !== '', api_key_len: config.mail.brevoApiKey.length },
    'konfigurasi mailer',
  );

  const mailer = createMailer();

  const app = createApp({ pool, redisClient, mailer });

  startServer({
    app,
    pool,
    redisClient,
    async closeDependencies() {
      await redisClient.quit().catch((error) => logger.error({ err: error }, 'gagal menutup redis'));
      await pool.end().catch((error) => logger.error({ err: error }, 'gagal menutup database'));
    },
  });
}

main().catch((error) => {
  logger.fatal({ err: error }, 'startup gagal');
  process.exit(1);
});
