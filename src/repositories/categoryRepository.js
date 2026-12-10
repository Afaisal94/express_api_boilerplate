import { categoryFromRow } from '../models/category.js';
import { ErrCategoryNotFound } from '../models/errors.js';

export function createCategoryRepository(db) {
  return {
    async findAll() {
      const { rows } = await db.query(
        `SELECT id, category, created_at, updated_at
         FROM categories
         WHERE deleted_at IS NULL
         ORDER BY id DESC`,
      );

      return rows.map(categoryFromRow);
    },

    async findById(id) {
      const { rows } = await db.query(
        `SELECT id, category, created_at, updated_at
         FROM categories
         WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );

      if (rows.length === 0) throw ErrCategoryNotFound;
      return categoryFromRow(rows[0]);
    },

    async create(category) {
      const { rows } = await db.query(
        `INSERT INTO categories (category, created_at, updated_at)
         VALUES ($1, NOW(), NOW())
         RETURNING id, created_at, updated_at`,
        [category.category],
      );

      return { ...category, id: rows[0].id, createdAt: rows[0].created_at, updatedAt: rows[0].updated_at };
    },

    async update(category) {
      const { rowCount } = await db.query(
        'UPDATE categories SET category = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [category.category, category.id],
      );

      if (rowCount === 0) throw ErrCategoryNotFound;
    },

    async remove(id) {
      const { rowCount } = await db.query('UPDATE categories SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL', [
        id,
      ]);

      if (rowCount === 0) throw ErrCategoryNotFound;
    },
  };
}

export default createCategoryRepository;
