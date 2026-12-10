import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createSecurityHeaders, missingSecurityHeaders, SECURITY_HEADERS } from '../../src/middlewares/security.js';
import { requireJson } from '../../src/middlewares/validate.js';
import { errorHandler, notFoundHandler } from '../../src/middlewares/errorHandler.js';

function buildApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(createSecurityHeaders());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', requireJson());
  app.post('/api/echo', (req, res) => res.status(200).json({ success: true, data: req.body }));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('security headers', () => {
  it('mengirim tepat 6 header wajib sesuai PRD 13.2', async () => {
    const res = await request(buildApp()).get('/');

    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(res.headers[name.toLowerCase()]).toBe(value);
    }

    expect(missingSecurityHeaders(res.headers)).toEqual([]);
  });

  it('tidak mengirim header bawaan yang tidak diminta', async () => {
    const res = await request(buildApp()).get('/');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['cross-origin-opener-policy']).toBeUndefined();
    expect(res.headers['cross-origin-resource-policy']).toBeUndefined();
    expect(res.headers['origin-agent-cluster']).toBeUndefined();
  });
});

describe('requireJson', () => {
  it('menolak body non-JSON dengan 400 Invalid request body', async () => {
    const res = await request(buildApp())
      .post('/api/echo')
      .set('Content-Type', 'text/plain')
      .send('halo');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Invalid request body' });
  });

  it('menerima Content-Type application/json beserta charset', async () => {
    const res = await request(buildApp())
      .post('/api/echo')
      .set('Content-Type', 'application/json; charset=utf-8')
      .send({ a: 1 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { a: 1 } });
  });

  it('tidak menyentuh request tanpa method ber-body', async () => {
    const res = await request(buildApp()).get('/api/echo');

    expect(res.status).toBe(404);
  });
});
