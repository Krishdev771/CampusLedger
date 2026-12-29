import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { BACKEND_ROOT } from './config/env.js';
import { query } from './config/database.js';
import { requireAppHeader } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import facultyRoutes from './routes/faculty.routes.js';
import studentRoutes from './routes/student.routes.js';

export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:'] } } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', requireAppHeader, (req, res, next) => {
    res.set('Cache-Control', 'no-store'); // responses hold personal data
    next();
  });
  app.get('/api/health', async (req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', notFoundHandler);

  // After "npm run build", this server also serves the frontend.
  const frontend = path.join(BACKEND_ROOT, '../frontend/dist');
  if (fs.existsSync(frontend)) {
    app.use(express.static(frontend));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(frontend, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
