// Gives each test file its own temporary database, so files run in parallel
// and never touch development data.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import supertest from 'supertest';

export const PASSWORD = 'Testing@123';

export async function startTestApp(name) {
  process.env.NODE_ENV = 'test';
  process.env.DB_NAME = `campusledger_test_${name}`;
  process.env.STORAGE_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'campusledger-'));

  // Imported here because configuration is read when these modules load.
  const { migrate } = await import('../../src/database/migrate.js');
  const { seed } = await import('../../src/database/seed.js');
  const db = await import('../../src/config/database.js');
  const { createApp } = await import('../../src/app.js');
  const { stopFaceEngine } = await import('../../src/services/face/faceEngine.js');
  await migrate({ reset: true, log: () => {} });
  await seed({ password: PASSWORD, log: () => {} });
  const app = createApp();

  const client = () => supertest.agent(app).set('X-Requested-With', 'CampusLedger');
  return {
    ...db,
    client,
    storageDir: process.env.STORAGE_DIR,
    async signIn(login) {
      const agent = client();
      const res = await agent.post('/api/auth/login').send({ email: `${login}@campusledger.test`, password: PASSWORD });
      if (res.status !== 200) throw new Error(`Sign-in failed: ${JSON.stringify(res.body)}`);
      return Object.assign(agent, { user: res.body.user });
    },
    async stop() {
      await db.query('DROP DATABASE ??', [process.env.DB_NAME]);
      await Promise.all([db.pool.end(), stopFaceEngine()]);
      await fs.rm(process.env.STORAGE_DIR, { recursive: true, force: true });
    },
  };
}
