import { roleFromRow } from '../models/role.js';
import { ErrRoleNotFound } from '../models/errors.js';

export function createRoleRepository(db) {
  return {
    async findByName(name) {
      const { rows } = await db.query('SELECT id, name, created_at, updated_at FROM roles WHERE name = $1', [name]);

      if (rows.length === 0) throw ErrRoleNotFound;
      return roleFromRow(rows[0]);
    },

    async findById(id) {
      const { rows } = await db.query('SELECT id, name, created_at, updated_at FROM roles WHERE id = $1', [id]);

      if (rows.length === 0) throw ErrRoleNotFound;
      return roleFromRow(rows[0]);
    },
  };
}

export default createRoleRepository;
