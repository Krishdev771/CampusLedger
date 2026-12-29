import { query, transaction } from '../config/database.js';

/** All settings are numeric; returns { minimum_attendance_percent: 75, ... }. */
export async function getSettings(conn) {
  const rows = await query('SELECT setting_key, setting_value FROM system_settings', [], conn);
  return Object.fromEntries(rows.map((row) => [row.setting_key, Number(row.setting_value)]));
}

export async function updateSettings(changes) {
  await transaction(async (conn) => {
    for (const [key, value] of Object.entries(changes)) {
      await query('UPDATE system_settings SET setting_value = ? WHERE setting_key = ?', [String(value), key], conn);
    }
  });
  return getSettings();
}
