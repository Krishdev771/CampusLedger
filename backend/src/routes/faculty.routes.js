import { Router } from 'express';
import * as controller from '../controllers/faculty.controller.js';
import * as sessions from '../controllers/session.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { closeBody, params, recordBody, reviewBody, sessionsQuery, startSessionBody, verifyBody } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth, requireRole('faculty'));

router.get('/classes', controller.classes);
router.get('/schedule', controller.schedule);
router.get('/classes/:assignmentId/statistics', validate(params('assignmentId')), controller.classStatistics);
router.get('/classes/:assignmentId/students/:studentId', validate(params('assignmentId', 'studentId')), controller.studentInClass);

router.get('/sessions', validate({ query: sessionsQuery }), sessions.list);
router.post('/sessions', validate({ body: startSessionBody }), sessions.start);
router.get('/sessions/:sessionId', validate(params('sessionId')), sessions.detail);
router.post('/sessions/:sessionId/close', validate({ ...params('sessionId'), body: closeBody }), sessions.close);
router.post('/sessions/:sessionId/cancel', validate(params('sessionId')), sessions.cancel);
router.post('/sessions/:sessionId/qr', validate(params('sessionId')), sessions.qrToken);
router.post('/sessions/:sessionId/verify', uploadImage, validate({ ...params('sessionId'), body: verifyBody }), sessions.verify);
router.put('/sessions/:sessionId/records/:studentId', validate({ ...params('sessionId', 'studentId'), body: recordBody }), sessions.setRecord);

router.post('/verifications/:verificationId/review', validate({ ...params('verificationId'), body: reviewBody }), sessions.review);
router.get('/verifications/:verificationId/image', validate(params('verificationId')), sessions.image);
export default router;
