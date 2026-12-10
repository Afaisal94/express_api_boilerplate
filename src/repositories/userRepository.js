import { userFromRow } from '../models/user.js';
import { ErrUserNotFound, ErrEmailAlreadyExists, ErrPhoneAlreadyExists } from '../models/errors.js';

const USER_COLUMNS = `id, uuid, name, email, phone, password_hash, role_id, is_active,
       email_verified_at, last_login_at, created_at, updated_at`;

const UNIQUE_VIOLATION = '23505';

/**
 * Terjemahkan unique violation PostgreSQL menjadi domain error.
 */
export function translateUniqueViolation(error) {
  if (error?.code !== UNIQUE_VIOLATION) return error;

  const constraint = String(error.constraint ?? '');
  const detail = String(error.detail ?? '');

  if (constraint.includes('email') || detail.includes('(email)')) return ErrEmailAlreadyExists;
  if (constraint.includes('phone') || detail.includes('(phone)')) return ErrPhoneAlreadyExists;

  return error;
}

export function createUserRepository(db) {
  async function findByColumn(column, value) {
    const { rows } = await db.query(`SELECT ${USER_COLUMNS} FROM users WHERE ${column} = $1 AND deleted_at IS NULL`, [
      value,
    ]);

    if (rows.length === 0) throw ErrUserNotFound;
    return userFromRow(rows[0]);
  }

  return {
    findById(id) {
      return findByColumn('id', id);
    },

    findByUUID(uuid) {
      return findByColumn('uuid', uuid);
    },

    findByEmail(email) {
      return findByColumn('email', email);
    },

    findByPhone(phone) {
      return findByColumn('phone', phone);
    },

    async create(user) {
      try {
        const { rows } = await db.query(
          `INSERT INTO users (uuid, name, email, phone, password_hash, role_id, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
           RETURNING ${USER_COLUMNS}`,
          [user.uuid, user.name, user.email, user.phone, user.passwordHash, user.roleId, user.isActive],
        );

        return userFromRow(rows[0]);
      } catch (error) {
        throw translateUniqueViolation(error);
      }
    },

    async update(user) {
      try {
        const { rowCount } = await db.query(
          `UPDATE users SET name = $1, email = $2, phone = $3, password_hash = $4,
                  role_id = $5, is_active = $6, email_verified_at = $7,
                  last_login_at = $8, updated_at = NOW()
           WHERE id = $9 AND deleted_at IS NULL`,
          [
            user.name,
            user.email,
            user.phone,
            user.passwordHash,
            user.roleId,
            user.isActive,
            user.emailVerifiedAt,
            user.lastLoginAt,
            user.id,
          ],
        );

        if (rowCount === 0) throw ErrUserNotFound;
      } catch (error) {
        throw translateUniqueViolation(error);
      }
    },

    async updateLastLogin(id, when = new Date()) {
      const { rowCount } = await db.query(
        'UPDATE users SET last_login_at = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [when, id],
      );
      return rowCount > 0;
    },
  };
}

export default createUserRepository;
