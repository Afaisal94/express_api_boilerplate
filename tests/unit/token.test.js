import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  JWT_ALGORITHM,
  TokenError,
  generateAccessToken,
  generateOtpCode,
  generateRefreshToken,
  hashRefreshToken,
  parseAccessToken,
} from '../../src/utils/token.js';

const SECRET = 'unit-test-secret-value-with-32-chars-min';

describe('utils/token', () => {
  it('menghasilkan dan membaca access token yang valid', () => {
    const token = generateAccessToken(SECRET, { userId: 7, uuid: 'uuid-7', email: 'a@b.com', role: 'user' }, 900);
    const claims = parseAccessToken(SECRET, token);

    expect(claims).toEqual({ userId: 7, uuid: 'uuid-7', email: 'a@b.com', role: 'user' });
  });

  it('menolak signature yang salah', () => {
    const token = generateAccessToken(SECRET, { userId: 1, uuid: 'u', email: 'e', role: 'user' }, 900);
    expect(() => parseAccessToken('secret-lain-yang-cukup-panjang-32', token)).toThrow();
  });

  it('menolak token yang sudah expired', () => {
    const token = jwt.sign({ user_id: 1 }, SECRET, { algorithm: JWT_ALGORITHM, expiresIn: -10 });
    expect(() => parseAccessToken(SECRET, token)).toThrow();
  });

  it('menolak algoritma selain HS256', () => {
    const token = jwt.sign({ user_id: 1 }, 'secret', { algorithm: 'HS512' });
    expect(() => parseAccessToken(SECRET, token)).toThrow();
  });

  it('menghasilkan refresh token opaque 64 hex dan hash deterministik', () => {
    const pair = generateRefreshToken();

    expect(pair.token).toMatch(/^[0-9a-f]{64}$/);
    expect(pair.hash).toBe(hashRefreshToken(pair.token));
    expect(pair.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hash refresh token bersifat deterministik dan berbeda antar token', () => {
    expect(hashRefreshToken('abc')).toBe(hashRefreshToken('abc'));
    expect(hashRefreshToken('abc')).not.toBe(hashRefreshToken('abd'));
  });

  it('menghasilkan OTP 6 digit numerik', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/);
    }
  });

  it('TokenError membawa nama kelas yang stabil', () => {
    const error = new TokenError('gagal');
    expect(error.name).toBe('TokenError');
  });
});
