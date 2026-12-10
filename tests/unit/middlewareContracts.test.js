import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import config from '../../src/config/index.js';
import { createAuthMiddleware } from '../../src/middlewares/auth.js';
import { TokenBucket, createRateLimiter } from '../../src/middlewares/rateLimit.js';
import { validateBody, validatedBody } from '../../src/middlewares/validate.js';
import { errorHandler, notFoundHandler } from '../../src/middlewares/errorHandler.js';
import { generateAccessToken } from '../../src/utils/token.js';
import { registerSchema } from '../../src/dtos/authDto.js';
import { createPostSchema } from '../../src/dtos/postDto.js';

function buildAuthApp() {
  const app = express();
  app.get('/protected', createAuthMiddleware(), (req, res) =>
    res.status(200).json({ success: true, data: req.auth }),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

function validToken(overrides = {}) {
  return generateAccessToken(
    config.jwt.secret,
    { userId: 7, uuid: 'abc', email: 'a@b.c', role: 'user', ...overrides },
    900,
  );
}

describe('auth middleware', () => {
  it('menolak tanpa header authorization', async () => {
    const res = await request(buildAuthApp()).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Missing authorization header' });
  });

  it.each([
    ['Basic abc'],
    ['Bearer'],
    ['Bearer '],
    ['abc'],
  ])('menolak format header %s', async (header) => {
    const res = await request(buildAuthApp()).get('/protected').set('Authorization', header);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid authorization header format. Use Bearer <token>');
  });

  it('menolak token dengan signature salah', async () => {
    const res = await request(buildAuthApp())
      .get('/protected')
      .set('Authorization', `Bearer ${invalidSignatureToken()}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid or expired access token');
  });

  it('menerima token valid dan mengisi req.auth', async () => {
    const res = await request(buildAuthApp())
      .get('/protected')
      .set('Authorization', `Bearer ${validToken()}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ userId: 7, uuid: 'abc', email: 'a@b.c', role: 'user' });
  });

  it('menerima skema bearer huruf besar', async () => {
    const res = await request(buildAuthApp())
      .get('/protected')
      .set('Authorization', `BEARER ${validToken()}`);

    expect(res.status).toBe(200);
  });
});

function invalidSignatureToken() {
  // Token dengan payload sama tetapi ditandatangani kunci lain.
  return generateAccessToken(
    'kunci-lain-yang-cukup-panjang-untuk-hs256-abcdef',
    { userId: 1, uuid: 'x', email: 'x@y.z', role: 'user' },
    900,
  );
}

describe('TokenBucket', () => {
  it('mengizinkan sejumlah burst lalu menolak', () => {
    const bucket = new TokenBucket(1, 2, 0);

    expect(bucket.allow()).toBe(true);
    expect(bucket.allow()).toBe(true);
    expect(bucket.allow()).toBe(false);
  });

  it('mengisi ulang sesuai waktu berjalan', () => {
    let current = 0;
    const bucket = new TokenBucket(1, 1, current);

    expect(bucket.allow(current)).toBe(true);
    expect(bucket.allow(current)).toBe(false);

    current = 2000;
    expect(bucket.allow(current)).toBe(true);
  });

  it('menghitung waktu isi penuh', () => {
    const bucket = new TokenBucket(2, 4, 0);

    expect(bucket.fullRefillSeconds()).toBe(2);
  });
});

describe('rate limit middleware', () => {
  it('mengembalikan 429 setelah burst terlampaui', async () => {
    const app = express();
    app.use(createRateLimiter({ rps: 1, burst: 2 }));
    app.get('/', (req, res) => res.status(200).json({ success: true }));
    app.use(errorHandler);

    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).get('/')).status).toBe(200);

    const res = await request(app).get('/');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      success: false,
      message: 'Too many requests. Please slow down.',
    });
  });

  it('membersihkan entri IP yang sudah lama idle', async () => {
    let current = 0;
    const limiter = createRateLimiter({ rps: 1, burst: 1, now: () => current });

    const app = express();
    app.use(limiter);
    app.get('/', (req, res) => res.status(200).json({ success: true }));
    app.use(errorHandler);

    await request(app).get('/');
    expect(limiter.buckets.size).toBe(1);

    current = 120_000;
    limiter.sweep(current);
    expect(limiter.buckets.size).toBe(0);

    limiter.close();
  });
});

describe('validateBody', () => {
  function buildValidateApp() {
    const app = express();
    app.use(express.json());
    app.post('/v', validateBody(registerSchema), (req, res) =>
      res.status(200).json({ success: true, data: validatedBody(req) }),
    );
    app.post('/post', validateBody(createPostSchema), (req, res) =>
      res.status(200).json({ success: true, data: validatedBody(req) }),
    );
    app.use(errorHandler);
    return app;
  }

  it('meneruskan body valid yang sudah dinormalisasi', async () => {
    const res = await request(buildValidateApp()).post('/v').send({
      name: 'Budi',
      email: 'a@b.c',
      phone: '081234567890',
      password: 'rahasia123',
      confirm_password: 'rahasia123',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('a@b.c');
  });

  it('mengembalikan daftar error per field', async () => {
    const res = await request(buildValidateApp()).post('/v').send({ name: 'B' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation error');
    expect(res.body.errors).toEqual(
      expect.arrayContaining([{ field: 'Name', message: 'Should be at least 2 characters' }]),
    );
  });

  it('mengembalikan Invalid request body untuk body berisi tipe salah', async () => {
    const res = await request(buildValidateApp())
      .post('/v')
      .set('Content-Type', 'application/json')
      .send({ name: [], email: 'a@b.c', phone: '081234567890', password: 'rahasia123', confirm_password: 'rahasia123' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid request body');
    expect(typeof res.body.error).toBe('string');
  });

  it('menolak category_id pecahan sebagai Invalid request body', async () => {
    const res = await request(buildValidateApp()).post('/post').send({
      title: 'Post',
      content: 'Isi post',
      category_id: 1.5,
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid request body');
    expect(res.body.error).toContain('category_id');
  });
});

describe('errorHandler', () => {
  it('mengubah payload terlalu besar menjadi 400', async () => {
    const app = express();
    app.use(express.json({ limit: '1b' }));
    app.post('/', (req, res) => res.status(200).json({ ok: true }));
    app.use(errorHandler);

    const res = await request(app).post('/').send({ a: 'x'.repeat(100) });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Request body too large' });
  });

  it('menyamarkan error tak terduga dan mencatatnya', async () => {
    const app = express();
    app.get('/', () => {
      throw new Error('boom');
    });
    app.use(errorHandler);

    const res = await request(app).get('/');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: 'Internal server error' });
    expect(JSON.stringify(res.body)).not.toContain('boom');
  });
});

