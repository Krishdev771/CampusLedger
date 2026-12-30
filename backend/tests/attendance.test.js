// The whole camera workflow, with real photos and the real recognition models.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { blankImage, face, groupPhoto } from './helpers/faces.js';
import { startTestApp } from './helpers/testApp.js';

let app, admin, faculty, otherFaculty, krish, ananya, dev, classId, sessionId;

before(async () => {
  app = await startTestApp('attendance');
  [admin, faculty, otherFaculty, krish, ananya, dev] = await Promise.all(
    ['admin', 'meera.krishnan', 'arjun.sethi', 'krish.tanwar', 'ananya.iyer', 'dev.malhotra'].map(app.signIn),
  );
  const classes = (await faculty.get('/api/faculty/classes')).body;
  classId = classes.find((item) => item.subjectCode === 'CS251' && item.sectionName === 'A').id;
});
after(() => app.stop());

const enrol = (student, image) => admin.post(`/api/admin/students/${student.user.id}/face`).attach('image', image, 'frame.jpg');
const verify = (image, studentId = '') =>
  faculty.post(`/api/faculty/sessions/${sessionId}/verify`).field('studentId', String(studentId)).attach('image', image, 'frame.jpg');
const captures = async () => (await fs.readdir(path.join(app.storageDir, 'captures')).catch(() => [])).length;

test('face enrolment needs consent, one clear face and a unique person', async () => {
  assert.equal((await enrol(krish, await face('one'))).body.error.code, 'CONSENT_REQUIRED');
  await krish.post('/api/student/face-consent');
  await ananya.post('/api/student/face-consent');

  assert.equal((await enrol(krish, await blankImage())).body.error.code, 'NO_FACE');
  assert.equal((await enrol(krish, groupPhoto)).body.error.code, 'MULTIPLE_FACES');
  for (const variant of [0, 1, 2]) {
    const res = await enrol(krish, await face('one', variant));
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.samples, variant + 1);
  }
  assert.equal((await enrol(krish, await face('two'))).body.error.code, 'SAMPLE_MISMATCH');
  assert.equal((await enrol(ananya, await face('one', 3))).body.error.code, 'FACE_ALREADY_ENROLLED');
  for (const variant of [0, 1, 2]) assert.equal((await enrol(ananya, await face('two', variant))).status, 201);
});

test('templates are encrypted in the database', async () => {
  const [a, b] = await app.query('SELECT template FROM face_templates WHERE student_id = ? LIMIT 2', [krish.user.id]);
  assert.equal(a.template.length, 128 * 4 + 28);
  assert.notDeepEqual(a.template, b.template);
});

test('only the assigned faculty member can start a session, and only once', async () => {
  const start = (agent) => agent.post('/api/faculty/sessions').send({ assignmentId: classId, topic: 'Normalisation' });
  assert.equal((await start(otherFaculty)).status, 403);
  const results = await Promise.all([start(faculty), start(faculty)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409]);
  const created = results.find((res) => res.status === 201).body;
  sessionId = created.session.id;
  assert.equal(created.roster.length, 12);
  assert.ok(created.roster.every((row) => row.status === null), 'nobody is present by default');
});

test('verifies the right person, and only once', async () => {
  const res = await verify(await face('one', 3));
  assert.equal(res.body.outcome, 'matched', JSON.stringify(res.body));
  assert.equal(res.body.student.studentId, krish.user.id);
  assert.equal((await verify(await face('one', 1))).body.outcome, 'duplicate');
  const { total } = await app.queryOne('SELECT COUNT(*) AS total FROM attendance_records WHERE session_id = ?', [sessionId]);
  assert.equal(total, 1);
});

test('refuses a proxy: a stranger, or a classmate posing as someone else', async () => {
  const stranger = await verify(await face('three'));
  assert.equal(stranger.body.outcome, 'no_match');
  assert.equal(stranger.body.student, null);
  assert.equal((await verify(await face('two', 3), dev.user.id)).body.outcome, 'no_match');
  assert.equal((await verify(await blankImage())).body.outcome, 'no_face');
  const present = await app.queryOne("SELECT COUNT(*) AS n FROM attendance_records WHERE session_id = ? AND status = 'present'", [sessionId]);
  assert.equal(present.n, 1);
  assert.equal(await captures(), 3, 'one match and two captures for review are stored');
});

test('two simultaneous scans of one student give one record', async () => {
  const image = await face('two', 3);
  const outcomes = (await Promise.all([verify(image), verify(image)])).map((res) => res.body.outcome).sort();
  assert.deepEqual(outcomes, ['duplicate', 'matched']);
});

test('unrelated faculty cannot see or change the session', async () => {
  const base = `/api/faculty/sessions/${sessionId}`;
  assert.equal((await otherFaculty.get(base)).status, 403);
  assert.equal((await otherFaculty.post(`${base}/close`).send({})).status, 403);
  assert.equal((await otherFaculty.put(`${base}/records/${dev.user.id}`).send({ status: 'present', reason: 'test' })).status, 403);
  const { captures: list } = (await faculty.get(base)).body;
  const image = `/api/faculty/verifications/${list.find((item) => item.hasImage).id}/image`;
  assert.equal((await otherFaculty.get(image)).status, 403);
  const allowed = await faculty.get(image);
  assert.equal(allowed.headers['content-type'], 'image/jpeg');
  assert.deepEqual([...allowed.body.subarray(0, 2)], [0xff, 0xd8], 'decrypts to a JPEG');
});

test('students cannot see a session before it is closed', async () => {
  assert.equal((await krish.get(`/api/student/lectures/${sessionId}/classmates`)).status, 404);
});

test('faculty resolve failures, then closing marks the rest absent', async () => {
  const close = (body = {}) => faculty.post(`/api/faculty/sessions/${sessionId}/close`).send(body);
  assert.equal((await close()).body.error.code, 'PENDING_REVIEWS');

  const pending = (await faculty.get(`/api/faculty/sessions/${sessionId}`)).body.captures.filter((item) => item.reviewStatus === 'pending');
  assert.equal(pending.length, 2);
  const review = (index, body) => faculty.post(`/api/faculty/verifications/${pending[index].id}/review`).send(body);
  assert.equal((await review(0, { action: 'approve', studentId: dev.user.id })).status, 400, 'a reason is required');
  assert.equal((await review(0, { action: 'approve', studentId: dev.user.id, reason: 'Identity card checked' })).status, 204);
  assert.equal((await review(0, { action: 'dismiss' })).status, 409);
  assert.equal((await review(1, { action: 'dismiss' })).status, 204);

  const { session, roster } = (await close()).body;
  assert.equal(session.status, 'closed');
  assert.equal(roster.filter((row) => row.status === 'present').length, 3);
  assert.equal(roster.filter((row) => row.status === 'absent').length, 9);
  assert.equal(roster.find((row) => row.studentId === dev.user.id).method, 'manual');
  assert.equal((await verify(await face('one'))).status, 409, 'a closed session takes no scans');
});

test('corrections are audited and limited to the correction window', async () => {
  const correct = (agent, area, body) => agent.put(`/api/${area}/sessions/${sessionId}/records/${dev.user.id}`).send(body);
  assert.equal((await correct(faculty, 'faculty', { status: 'absent', reason: 'Left after roll call' })).status, 200);
  assert.equal((await correct(faculty, 'faculty', { status: 'absent', reason: 'Left after roll call' })).status, 409);
  const audit = await app.query(
    `SELECT old_status, new_status, changed_by FROM attendance_corrections ac JOIN attendance_records r ON r.id = ac.record_id
     WHERE r.session_id = ? AND r.student_id = ? ORDER BY ac.id`, [sessionId, dev.user.id]);
  assert.deepEqual(audit.map((row) => [row.old_status, row.new_status]), [[null, 'present'], ['present', 'absent']]);

  await app.query('UPDATE attendance_sessions SET ended_at = NOW() - INTERVAL 8 DAY WHERE id = ?', [sessionId]);
  assert.equal((await correct(faculty, 'faculty', { status: 'present', reason: 'Too late' })).status, 403);
  assert.equal((await correct(admin, 'admin', { status: 'present', reason: 'Approved by office' })).status, 200);
});

test('classmates see verified names and roll numbers only', async () => {
  const res = await krish.get(`/api/student/lectures/${sessionId}/classmates`);
  assert.equal(res.body.lecture.present, 3);
  assert.equal(res.body.lecture.enrolled, 12);
  assert.deepEqual(res.body.students.map((row) => row.fullName), ['Krish Tanwar', 'Ananya Iyer', 'Dev Malhotra']);
  assert.deepEqual(Object.keys(res.body.students[0]).sort(), ['fullName', 'isMe', 'rollNumber']);
  const outsider = await app.signIn('farhan.ali');
  assert.equal((await outsider.get(`/api/student/lectures/${sessionId}/classmates`)).status, 403);
});

test('withdrawing consent deletes templates and stored images', async () => {
  const before = await captures();
  const res = await krish.delete('/api/student/face-consent');
  assert.deepEqual([res.body.consented, res.body.samples], [false, 0]);
  assert.ok(await captures() < before);
});

test('a cancelled session leaves no attendance behind', async () => {
  const started = await faculty.post('/api/faculty/sessions').send({ assignmentId: classId });
  assert.equal(started.status, 201);
  const summary = async () => (await dev.get('/api/student/summary')).body.overall;
  const previous = await summary();
  await faculty.put(`/api/faculty/sessions/${started.body.session.id}/records/${dev.user.id}`).send({ status: 'present', reason: 'Camera fault' });
  assert.equal((await faculty.post(`/api/faculty/sessions/${started.body.session.id}/cancel`)).status, 204);
  assert.deepEqual(await summary(), previous);
});
