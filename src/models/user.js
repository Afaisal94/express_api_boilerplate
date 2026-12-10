/**
 * Entitas User (domain). Tidak bergantung pada framework/driver.
 */
export function createUser(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    uuid: overrides.uuid ?? '',
    name: overrides.name ?? '',
    email: overrides.email ?? '',
    phone: overrides.phone ?? '',
    passwordHash: overrides.passwordHash ?? '',
    roleId: overrides.roleId ?? 0,
    roleName: overrides.roleName ?? '',
    isActive: overrides.isActive ?? false,
    emailVerifiedAt: overrides.emailVerifiedAt ?? null,
    lastLoginAt: overrides.lastLoginAt ?? null,
    createdAt: overrides.createdAt ?? null,
    updatedAt: overrides.updatedAt ?? null,
    deletedAt: overrides.deletedAt ?? null,
  };
}

/**
 * Petakan baris database (snake_case) menjadi entitas user (camelCase).
 */
export function userFromRow(row, roleName = '') {
  if (!row) return null;

  return createUser({
    id: row.id,
    uuid: row.uuid,
    name: row.name,
    email: row.email,
    phone: row.phone,
    passwordHash: row.password_hash,
    roleId: row.role_id,
    roleName: roleName || row.role_name || '',
    isActive: row.is_active,
    emailVerifiedAt: row.email_verified_at ?? null,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    deletedAt: row.deleted_at ?? null,
  });
}

export function isEmailVerified(user) {
  return Boolean(user && user.emailVerifiedAt);
}

export default { createUser, userFromRow, isEmailVerified };
