// Applies database/migrations/*.sql in order and records each one, so running
// it again only applies new files. "--reset" drops the database first.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mysql from 'mysql2/promise';
import { BACKEND_ROOT, env } from '../config/env.js';

const MIGRATIONS_DIR = path.join(BACKEND_ROOT, 'database/migrations');

export async function migrate({ reset = false, log = console.log } = {}) {
  if (reset && env.nodeEnv === 'production') {
    throw new Error('Refusing to reset a production database.');
  }
  const { host, port, user, password, database } = env.db;
  const conn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });
  try {
    const name = mysql.escapeId(database);
    if (reset) await conn.query(`DROP DATABASE IF EXISTS ${name}`);
    await conn.query(`CREATE DATABASE IF NOT EXISTS ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    await conn.query(`USE ${name}`);
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(190) PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    const [rows] = await conn.query('SELECT filename FROM schema_migrations');
    const applied = new Set(rows.map((row) => row.filename));
    const files = (await fs.readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      await conn.query(await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8'));
      await conn.query('INSERT INTO schema_migrations (filename) VALUES (?)', [file]);
      log(`Applied ${file}`);
    }
    log(`Database "${database}" is up to date.`);
  } finally {
    await conn.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate({ reset: process.argv.includes('--reset') }).catch((error) => {
    console.error(`Migration failed: ${error.message}`);
    process.exitCode = 1;
  });
}
