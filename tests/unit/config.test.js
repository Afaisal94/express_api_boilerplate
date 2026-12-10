import { describe, expect, it } from 'vitest';
import config from '../../src/config/index.js';
import { collectConfigErrors, buildPostgresDsn } from '../../src/config/index.js';

function cloneConfig() {
  return JSON.parse(JSON.stringify(config));
}

describe('config', () => {
  it('menerima JWT_SECRET yang kuat', () => {
    const cfg = cloneConfig();
    expect(collectConfigErrors(cfg)).toEqual([]);
  });

  it('menolak JWT_SECRET default', () => {
    const cfg = cloneConfig();
    cfg.jwt.secret = 'change-me-in-production';
    expect(collectConfigErrors(cfg)[0]).toContain('JWT_SECRET');
  });

  it('menolak JWT_SECRET kurang dari 32 karakter', () => {
    const cfg = cloneConfig();
    cfg.jwt.secret = 'pendek';
    expect(collectConfigErrors(cfg)[0]).toContain('kurang dari 32 karakter');
  });

  it('menolak DB_SSLMODE=disable saat production', () => {
    const cfg = cloneConfig();
    cfg.appEnv = 'production';
    cfg.db.sslmode = 'disable';
    expect(collectConfigErrors(cfg)[0]).toContain('DB_SSLMODE=disable');
  });

  it('menormalkan DSN dengan TimeZone Asia/Jakarta', () => {
    const dsn = buildPostgresDsn();
    expect(dsn).toMatch(/^postgres:\/\//);
    expect(dsn).toContain('TimeZone=Asia%2FJakarta');
  });
});
