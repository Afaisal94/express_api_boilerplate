import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { hasPostgres, hasRedis } from '../support/availability.js';

const postgresReady = await hasPostgres();
const redisReady = await hasRedis();

let pool;
let redisClient;
let app;

const mailer = {
  async sendOTP() {},
  async sendPasswordReset() {},
};

beforeAll(async () => {
  if (!postgresReady) return;

  const { createPool } = await import('../../src/database/postgres.js');
  const { createRedisClient } = await import('../../src/database/redis.js');

  pool = createPool();
  redisClient = createRedisClient();
  await redisClient.connect();

  app = createApp({ pool, redisClient, mailer, requestLogger: false });
});

afterAll(async () => {
  if (!postgresReady) return;
  await redisClient.quit();
  await pool.end();
});

/**
 * Integration test lapisan HTTP terhadap PostgreSQL/Redis nyata.
 * Dilewati otomatis bila service tidak tersedia di lingkungan ini.
 */
describe.skipIf(!postgresReady)('API kontrak (integration)', () => {
  it('GET / mengembalikan Hello World tanpa envelope', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Hello World!' });
  });

  it('GET /health melaporkan status dependency', async () => {
    const res = await request(app).get('/health');

    expect([200, 503]).toContain(res.status);
    expect(res.body.data).toHaveProperty('status');
    expect(res.body.data).toHaveProperty('database', 'ok');
    expect(res.body.data).toHaveProperty('redis', redisReady ? 'ok' : 'down');
  });

  it('route tidak dikenal memakai envelope 404', async () => {
    const res = await request(app).get('/tidak-ada');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route not found' });
  });

  it('endpoint terproteksi menolak tanpa token', async () => {
    const res = await request(app).get('/api/posts');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Missing authorization header' });
  });

  it('registrasi menolak password yang tidak cocok', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Budi',
      email: 'budi.integration@example.com',
      phone: '081234567890',
      password: 'rahasia123',
      confirm_password: 'rahasia456',
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Password and confirm password do not match',
    });
  });

  it('registrasi menolak body tanpa field wajib', async () => {
    const res = await request(app).post('/api/auth/register').send({});

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation error');
    expect(res.body.errors).toEqual(
      expect.arrayContaining([{ field: 'Name', message: 'This field is required' }]),
    );
  });

  it('rate limit mengembalikan 429 setelah burst terlampaui', async () => {
    const statuses = [];
    for (let i = 0; i < 20; i += 1) {
      const res = await request(app).post('/api/auth/login').send({});
      statuses.push(res.status);
    }

    expect(statuses).toContain(429);
  });
});
