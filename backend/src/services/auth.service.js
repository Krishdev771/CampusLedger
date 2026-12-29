import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { query, queryOne, transaction } from '../config/database.js';
import { AppError, badRequest } from '../utils/errors.js';
import { randomToken, sha256 } from '../utils/crypto.js';

export const SESSION_COOKIE = 'campusledger_session';
const BCRYPT_ROUNDS = 11;

// Compared against when the email is unknown, so both cases take equally long.
const DUMMY_HASH = bcrypt.hashSync(randomToken(), BCRYPT_ROUNDS);

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

const toPublicUser = (row) => ({ id: row.id, role: row.role, fullName: row.full_name, email: row.email });

export async function login(email, password) {
  const row = await queryOne('SELECT * FROM users WHERE email = ?', [email]);
  const matches = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !matches) throw new AppError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
  if (!row.is_active) throw new AppError(403, 'This account has been deactivated. Contact an administrator.', 'INACTIVE');

  const token = randomToken();
  await query('DELETE FROM user_sessions WHERE expires_at < NOW()');
  await query('INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, NOW() + INTERVAL ? HOUR)', [
    sha256(token), row.id, env.sessionHours,
  ]);
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [row.id]);
  return { token, user: toPublicUser(row) };
}

export async function findUserByToken(token) {
  const row = await queryOne(
    `SELECT u.id, u.role, u.full_name, u.email
     FROM user_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.is_active = 1`,
    [sha256(token)],
  );
  return row && toPublicUser(row);
}

export const logout = (token) => query('DELETE FROM user_sessions WHERE token_hash = ?', [sha256(token)]);

/** Ends every login session of a user, for example after deactivation. */
export const revokeSessions = (userId, conn) => query('DELETE FROM user_sessions WHERE user_id = ?', [userId], conn);

export async function changePassword(userId, currentToken, currentPassword, newPassword) {
  const row = await queryOne('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (!(await bcrypt.compare(currentPassword, row.password_hash))) {
    throw badRequest('Your current password is incorrect.', 'INVALID_CREDENTIALS');
  }
  const hash = await hashPassword(newPassword);
  await transaction(async (conn) => {
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId], conn);
    await query('DELETE FROM user_sessions WHERE user_id = ? AND token_hash <> ?', [userId, sha256(currentToken)], conn);
  });
}
