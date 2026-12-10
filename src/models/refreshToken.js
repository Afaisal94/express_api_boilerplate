export function createRefreshToken(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    uuid: overrides.uuid ?? '',
    userId: overrides.userId ?? 0,
    tokenHash: overrides.tokenHash ?? '',
    expiresAt: overrides.expiresAt ?? null,
    revokedAt: overrides.revokedAt ?? null,
    createdAt: overrides.createdAt ?? null,
  };
}

export function refreshTokenFromRow(row) {
  if (!row) return null;
  return createRefreshToken({
    id: row.id,
    uuid: row.uuid,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at ?? null,
    revokedAt: row.revoked_at ?? null,
    createdAt: row.created_at ?? null,
  });
}

export function isRevoked(token) {
  return Boolean(token && token.revokedAt);
}

export function isExpired(token, now = new Date()) {
  if (!token || !token.expiresAt) return true;
  return new Date(token.expiresAt).getTime() <= now.getTime();
}

export default { createRefreshToken, refreshTokenFromRow, isRevoked, isExpired };
