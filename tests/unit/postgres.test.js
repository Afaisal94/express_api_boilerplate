import { describe, expect, it } from 'vitest';
import config from '../../src/config/index.js';
import { buildPoolOptions } from '../../src/database/postgres.js';

function configWithSslMode(sslmode) {
  return { ...config, db: { ...config.db, sslmode } };
}

describe('PostgreSQL connection options', () => {
  it('applies DB_SSLMODE to the pool TLS options', () => {
    expect(buildPoolOptions({}, configWithSslMode('disable')).ssl).toBe(false);
    expect(buildPoolOptions({}, configWithSslMode('require')).ssl).toEqual({ rejectUnauthorized: false });
    expect(buildPoolOptions({}, configWithSslMode('verify-ca')).ssl).toMatchObject({
      rejectUnauthorized: true,
    });
    expect(buildPoolOptions({}, configWithSslMode('verify-full')).ssl).toEqual({ rejectUnauthorized: true });
  });

  it('sets the PostgreSQL session timezone to match the Go DSN', () => {
    expect(buildPoolOptions().options).toBe('-c TimeZone=Asia/Jakarta');
  });

  it('rejects unsupported SSL modes explicitly', () => {
    expect(() => buildPoolOptions({}, configWithSslMode('unknown'))).toThrow('Unsupported DB_SSLMODE: unknown');
  });
});
