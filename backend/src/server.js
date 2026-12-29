import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool, query } from './config/database.js';
import { stopFaceEngine, warmUpFaceEngine } from './services/face/faceEngine.js';
import { purgeExpiredImages } from './services/verification.service.js';

try {
  await query('SELECT 1 FROM users LIMIT 1');
} catch (error) {
  console.error(`Cannot use the database: ${error.message}`);
  console.error('Check the DB_ values in backend/.env, then run "npm run db:migrate".');
  process.exit(1);
}

const server = createApp().listen(env.port, () => console.log(`CampusLedger API listening on http://localhost:${env.port}`));
server.on('error', (error) => {
  console.error(`Cannot start the server: ${error.message}`);
  process.exit(1);
});
warmUpFaceEngine();

const purge = () => purgeExpiredImages().catch((error) => console.error('Image clean-up failed:', error.message));
purge();
const purgeTimer = setInterval(purge, 24 * 60 * 60 * 1000);

async function shutDown() {
  clearInterval(purgeTimer);
  server.closeAllConnections();
  server.close();
  await Promise.all([stopFaceEngine(), pool.end()]);
  process.exit(0);
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
