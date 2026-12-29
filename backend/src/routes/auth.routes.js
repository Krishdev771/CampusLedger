import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as controller from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginBody, passwordBody } from '../validators/schemas.js';

// Only failed attempts count, so a shared campus address is not locked out.
const failedAttemptLimit = () => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many failed attempts. Try again in 15 minutes.' } },
});

const router = Router();
router.post('/login', failedAttemptLimit(), validate({ body: loginBody }), controller.login);
router.post('/logout', requireAuth, controller.logout);
router.get('/me', requireAuth, controller.me);
router.post('/change-password', requireAuth, failedAttemptLimit(), validate({ body: passwordBody }), controller.changePassword);
export default router;
