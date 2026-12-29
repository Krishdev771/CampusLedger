import { Router } from 'express';
import * as controller from '../controllers/admin.controller.js';
import * as sessions from '../controllers/session.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import * as schemas from '../validators/schemas.js';

const { params } = schemas;
const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', validate({ query: schemas.semesterQuery }), controller.overview);

router.get('/users', validate({ query: schemas.usersQuery }), controller.listUsers);
router.post('/users', validate({ body: schemas.createUserBody }), controller.createUser);
router.put('/users/:id', validate({ ...params('id'), body: schemas.updateUserBody }), controller.updateUser);
router.patch('/users/:id/active', validate({ ...params('id'), body: schemas.activeBody }), controller.setUserActive);

router.get('/students/:id/face', validate(params('id')), controller.faceStatus);
router.post('/students/:id/face', uploadImage, validate(params('id')), controller.addFaceSample);
router.delete('/students/:id/face', validate(params('id')), controller.clearFaceSamples);

for (const [resource, body] of Object.entries(schemas.catalogBodies)) {
  const handlers = controller.catalogHandlers(resource);
  router.get(`/${resource}`, handlers.list);
  router.post(`/${resource}`, validate({ body }), handlers.create);
  router.put(`/${resource}/:id`, validate({ ...params('id'), body }), handlers.update);
  router.delete(`/${resource}/:id`, validate(params('id')), handlers.remove);
}

router.get('/assignments', validate({ query: schemas.semesterQuery }), controller.listAssignments);
router.post('/assignments', validate({ body: schemas.assignmentBody }), controller.createAssignment);
router.put('/assignments/:id/faculty', validate({ ...params('id'), body: schemas.reassignBody }), controller.reassignFaculty);
router.delete('/assignments/:id', validate(params('id')), controller.deleteAssignment);
router.get('/assignments/:id/students', validate(params('id')), controller.listEnrolments);
router.post('/assignments/:id/students', validate({ ...params('id'), body: schemas.enrolBody }), controller.enrolStudent);
router.delete('/assignments/:id/students/:studentId', validate(params('id', 'studentId')), controller.removeEnrolment);

router.get('/schedules', validate({ query: schemas.schedulesQuery }), controller.listSchedules);
router.post('/schedules', validate({ body: schemas.scheduleBody }), controller.createSchedule);
router.put('/schedules/:id', validate({ ...params('id'), body: schemas.scheduleBody }), controller.updateSchedule);
router.delete('/schedules/:id', validate(params('id')), controller.deleteSchedule);

router.get('/sessions', validate({ query: schemas.sessionsQuery }), sessions.list);
router.get('/sessions/:sessionId', validate(params('sessionId')), sessions.detail);
router.put('/sessions/:sessionId/records/:studentId', validate({ ...params('sessionId', 'studentId'), body: schemas.recordBody }), sessions.setRecord);
router.get('/verifications/:verificationId/image', validate(params('verificationId')), sessions.image);

router.get('/settings', controller.getSettings);
router.patch('/settings', validate({ body: schemas.settingsBody }), controller.updateSettings);
export default router;
