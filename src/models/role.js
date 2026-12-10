export function createRole(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    name: overrides.name ?? '',
    createdAt: overrides.createdAt ?? null,
    updatedAt: overrides.updatedAt ?? null,
  };
}

export function roleFromRow(row) {
  if (!row) return null;
  return createRole({
    id: row.id,
    name: row.name,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  });
}

export default { createRole, roleFromRow };
