import { Router } from 'express';
import * as controller from '../controllers/student.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { historyQuery, lecturesQuery, params, semesterQuery } from '../validators/schemas.js';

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
export default router;
