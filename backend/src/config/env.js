import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env'), quiet: true });

function required(name) {
  const value = process.env[name];
  if (!value || value.startsWith('replace_with')) {
    throw new Error(`${name} is not configured. Set it in backend/.env (see backend/.env.example).`);
  }
  return value;
}

const faceKey = required('FACE_ENCRYPTION_KEY');
if (!/^[0-9a-f]{64}$/i.test(faceKey)) {
  throw new Error('FACE_ENCRYPTION_KEY must be exactly 64 hexadecimal characters.');
}

// MySQL sends its public key to encrypt the password at login. Accepting that
// key is safe on this machine, but over a network it could be swapped, so
// remote servers need TLS (DB_SSL=true) instead.
const dbHost = process.env.DB_HOST || '127.0.0.1';
const dbIsLocal = ['127.0.0.1', 'localhost', '::1'].includes(dbHost);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  db: {
    host: dbHost,
    port: Number(process.env.DB_PORT) || 3306,
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD?.startsWith('replace_with') ? required('DB_PASSWORD') : process.env.DB_PASSWORD || '',
    database: required('DB_NAME'),
    timezone: process.env.DB_TIMEZONE || 'SYSTEM',
    ...(dbIsLocal && { allowPublicKeyRetrieval: true }),
    ...(process.env.DB_SSL === 'true' && { ssl: { rejectUnauthorized: true } }),
  },
  sessionHours: Number(process.env.SESSION_HOURS) || 8,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  faceKey: Buffer.from(faceKey, 'hex'),
  storageDir: process.env.STORAGE_DIR || path.join(BACKEND_ROOT, 'storage'),
};
