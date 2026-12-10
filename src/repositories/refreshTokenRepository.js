import { refreshTokenFromRow } from '../models/refreshToken.js';
import { ErrRefreshTokenNotFound } from '../models/errors.js';

export function createRefreshTokenRepository(db) {
  return {
    async create(token) {
      const { rows } = await db.query(
        `INSERT INTO refresh_tokens (uuid, user_id, token_hash, expires_at, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         RETURNING id, created_at`,
        [token.uuid, token.userId, token.tokenHash, token.expiresAt],
      );

      return { ...token, id: rows[0].id, createdAt: rows[0].created_at };
    },

    async findByTokenHash(tokenHash) {
      const { rows } = await db.query(
        `SELECT id, uuid, user_id, token_hash, expires_at, revoked_at, created_at
         FROM refresh_tokens
         WHERE token_hash = $1`,
        [tokenHash],
      );

      if (rows.length === 0) throw ErrRefreshTokenNotFound;
      return refreshTokenFromRow(rows[0]);
    },

    async revoke(id) {
      await db.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL', [id]);
    },

    async revokeAllByUserId(userId) {
      await db.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [
        userId,
      ]);
    },
  };
}

export default createRefreshTokenRepository;
