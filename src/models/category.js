export function createCategory(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    category: overrides.category ?? '',
    createdAt: overrides.createdAt ?? null,
    updatedAt: overrides.updatedAt ?? null,
    deletedAt: overrides.deletedAt ?? null,
  };
}

export function categoryFromRow(row) {
  if (!row) return null;
  return createCategory({
    id: row.id,
    category: row.category,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    deletedAt: row.deleted_at ?? null,
  });
}

export function categoryToResponse(category) {
  if (!category) return null;
  return {
    id: category.id,
    category: category.category,
    created_at: category.createdAt,
    updated_at: category.updatedAt,
  };
}

export function emptyCategoryResponse() {
  return { id: 0, category: '', created_at: null, updated_at: null };
}

export default { createCategory, categoryFromRow, categoryToResponse, emptyCategoryResponse };
