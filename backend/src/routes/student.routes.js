import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as controller from '../controllers/student.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { historyQuery, lecturesQuery, params, scanBody, semesterQuery } from '../validators/schemas.js';

// Counted per student: a whole class may share one campus address.
const checkInLimit = () => rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user.id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Wait a minute and try again.' } },
});

const router = Router();
router.use(requireAuth, requireRole('student'));

router.get('/profile', controller.profile);
router.post('/face-consent', controller.giveConsent);
router.delete('/face-consent', controller.withdrawConsent);
router.get('/summary', validate({ query: semesterQuery }), controller.summary);
router.get('/semesters', controller.semesters);
router.get('/attendance', validate({ query: historyQuery }), controller.history);
router.get('/upcoming', controller.upcoming);
router.get('/classes/:assignmentId/lectures', validate({ ...params('assignmentId'), query: lecturesQuery }), controller.lectures);
router.get('/lectures/:sessionId/classmates', validate(params('sessionId')), controller.classmates);

router.get('/check-in', controller.checkInState);
router.post('/check-in/scan', checkInLimit(), validate({ body: scanBody }), controller.scan);
router.post('/check-in/:sessionId/verify', checkInLimit(), uploadImage, validate(params('sessionId')), controller.verifySelf);
export default router;
