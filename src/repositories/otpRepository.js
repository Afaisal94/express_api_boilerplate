import { otpFromRow } from '../models/otp.js';
import { ErrOTPNotFound } from '../models/errors.js';

const OTP_COLUMNS = 'id, user_id, type, code_hash, expires_at, verified_at, attempts, created_at';

export function createOtpRepository(db) {
  return {
    async create(otp) {
      const { rows } = await db.query(
        `INSERT INTO otps (user_id, type, code_hash, expires_at, attempts, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         RETURNING id, created_at`,
        [otp.userId, otp.type, otp.codeHash, otp.expiresAt, otp.attempts],
      );

      return { ...otp, id: rows[0].id, createdAt: rows[0].created_at };
    },

    async findByUserAndType(userId, type) {
      const { rows } = await db.query(
        `SELECT ${OTP_COLUMNS} FROM otps
         WHERE user_id = $1 AND type = $2
         ORDER BY id DESC
         LIMIT 1`,
        [userId, type],
      );

      if (rows.length === 0) throw ErrOTPNotFound;
      return otpFromRow(rows[0]);
    },

    async update(otp) {
      const { rowCount } = await db.query(
        `UPDATE otps SET code_hash = $1, expires_at = $2, verified_at = $3, attempts = $4
         WHERE id = $5`,
        [otp.codeHash, otp.expiresAt, otp.verifiedAt, otp.attempts, otp.id],
      );

      if (rowCount === 0) throw ErrOTPNotFound;
    },

    async remove(id) {
      await db.query('DELETE FROM otps WHERE id = $1', [id]);
    },
  };
}

export default createOtpRepository;
