import { postFromRow } from '../models/post.js';
import { ErrPostNotFound } from '../models/errors.js';

const POST_SELECT = `
  SELECT
    p.id, p.title, p.content, p.category_id, p.created_at, p.updated_at,
    c.id AS c_id, c.category AS c_category, c.created_at AS c_created_at, c.updated_at AS c_updated_at
  FROM posts p
  LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL`;

export function createPostRepository(db) {
  return {
    async findAll() {
      const { rows } = await db.query(`${POST_SELECT}\n  ORDER BY p.id DESC`);
      return rows.map(postFromRow);
    },

    async findById(id) {
      const { rows } = await db.query(`${POST_SELECT}\n  WHERE p.id = $1`, [id]);

      if (rows.length === 0) throw ErrPostNotFound;
      return postFromRow(rows[0]);
    },

    async create(post) {
      const { rows } = await db.query(
        `INSERT INTO posts (title, content, category_id, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         RETURNING id, created_at, updated_at`,
        [post.title, post.content, post.categoryId],
      );

      return { ...post, id: rows[0].id, createdAt: rows[0].created_at, updatedAt: rows[0].updated_at };
    },

    async update(post) {
      await db.query('UPDATE posts SET title = $1, content = $2, category_id = $3, updated_at = NOW() WHERE id = $4', [
        post.title,
        post.content,
        post.categoryId,
        post.id,
      ]);
    },

    async remove(id) {
      const { rowCount } = await db.query('DELETE FROM posts WHERE id = $1', [id]);

      if (rowCount === 0) throw ErrPostNotFound;
    },
  };
}

export default createPostRepository;
