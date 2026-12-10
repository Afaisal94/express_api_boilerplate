/**
 * Setup environment untuk seluruh test.
 * Dijalankan sebelum setiap file test sehingga config terisi nilai yang valid
 * dan tidak bergantung pada .env lokal.
 */
process.env.APP_ENV = process.env.APP_ENV ?? 'test';
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'silent';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'unit-test-secret-value-with-32-chars-min';
process.env.DB_SSLMODE = process.env.DB_SSLMODE ?? 'disable';
process.env.TZ = process.env.TZ ?? 'Asia/Jakarta';
