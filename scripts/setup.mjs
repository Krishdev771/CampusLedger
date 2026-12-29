// First-time setup: installs dependencies and creates backend/.env with a
// fresh encryption key. An existing .env is never changed.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const folder of ['backend', 'frontend']) {
  console.log(`Installing ${folder} dependencies...`);
  const { status } = spawnSync('npm', ['ci'], { cwd: path.join(root, folder), stdio: 'inherit', shell: process.platform === 'win32' });
  if (status !== 0) process.exit(status ?? 1);
}

const envFile = path.join(root, 'backend/.env');
if (fs.existsSync(envFile)) {
  console.log('backend/.env already exists and was left unchanged.');
} else {
  const example = fs.readFileSync(path.join(root, 'backend/.env.example'), 'utf8');
  fs.writeFileSync(envFile, example.replace('replace_with_64_hex_characters', randomBytes(32).toString('hex')), { mode: 0o600 });
  console.log('Created backend/.env. Set DB_USER and DB_PASSWORD in it before running "npm run db:migrate".');
}
