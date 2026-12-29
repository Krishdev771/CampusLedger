import mysql from 'mysql2/promise';
import { env } from './env.js';

const { timezone, ...connection } = env.db;

export const pool = mysql.createPool({
  ...connection,
  connectionLimit: 10,
  dateStrings: true, // dates stay 'YYYY-MM-DD', with no time zone shifting
  decimalNumbers: true,
  stringifyObjects: true, // an object passed as a value can never become SQL
});

// Runs before any other statement on a new connection, so CURDATE() and NOW()
// use the campus time zone even when the MySQL server is set to another one.
pool.on('connection', (conn) => conn.query('SET time_zone = ?', [timezone]));

/** Run one parameterised statement. Pass a transaction connection to join it. */
export async function query(sql, params = [], conn = pool) {
  const [result] = await conn.query(sql, params);
  return result;
}

export async function queryOne(sql, params = [], conn = pool) {
  const rows = await query(sql, params, conn);
  return rows[0] ?? null;
}

/** Run `work` in a transaction: commit on success, roll back on any error. */
export async function transaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
