import { categoryToResponse, emptyCategoryResponse } from './category.js';

export function createPost(overrides = {}) {
  return {
    id: overrides.id ?? 0,
    title: overrides.title ?? '',
    content: overrides.content ?? '',
    categoryId: overrides.categoryId ?? 0,
    category: overrides.category ?? null,
    createdAt: overrides.createdAt ?? null,
    updatedAt: overrides.updatedAt ?? null,
  };
}

/**
 * Baris hasil LEFT JOIN categories. Kolom category memakai alias `c_*`
 * sehingga bisa dipetakan menjadi objek category bersarang.
 */
export function postFromRow(row) {
  if (!row) return null;

  const hasCategory = row.c_id !== null && row.c_id !== undefined;

  return createPost({
    id: row.id,
    title: row.title,
    content: row.content,
    categoryId: row.category_id,
    category: hasCategory
      ? {
          id: row.c_id,
          category: row.c_category,
          createdAt: row.c_created_at ?? null,
          updatedAt: row.c_updated_at ?? null,
          deletedAt: row.c_deleted_at ?? null,
        }
      : null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  });
}

export function postToResponse(post) {
  if (!post) return null;

  return {
    id: post.id,
    title: post.title,
    content: post.content,
    category_id: post.categoryId,
    category: post.category ? categoryToResponse(post.category) : emptyCategoryResponse(),
    created_at: post.createdAt,
    updated_at: post.updatedAt,
  };
}

export default { createPost, postFromRow, postToResponse };
