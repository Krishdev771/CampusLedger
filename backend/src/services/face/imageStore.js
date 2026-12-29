// Captured frames, encrypted on disk and served only through authorised routes.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { decrypt, encrypt } from '../../utils/crypto.js';

const directory = path.join(env.storageDir, 'captures');

export async function saveImage(buffer) {
  // Re-encoding shrinks the file and drops embedded metadata such as location.
  const jpeg = await sharp(buffer).rotate().resize({ width: 640, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
  const fileName = `${randomUUID()}.bin`;
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, fileName), encrypt(jpeg), { mode: 0o600 });
  return fileName;
}

export async function readImage(fileName) {
  return decrypt(await fs.readFile(path.join(directory, fileName)));
}

export const deleteImage = (fileName) => fs.rm(path.join(directory, fileName), { force: true });
