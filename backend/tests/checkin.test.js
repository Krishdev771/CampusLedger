// Student self-attendance: rotating code, then the student's own face.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { blankImage, face } from './helpers/faces.js';
import { startTestApp } from './helpers/testApp.js';

let app, admin, faculty, otherFaculty, krish, ananya, dev, farhan, classId, sessionId;

const startSession = async () => (await faculty.post('/api/faculty/sessions').send({ assignmentId: classId })).body.session.id;
const issue = async (id = sessionId) => (await faculty.post(`/api/faculty/sessions/${id}/qr`)).body.token;
const scan = (student, token) => student.post('/api/student/check-in/scan').send({ token });
const verify = (student, image, id = sessionId) => student.post(`/api/student/check-in/${id}/verify`).attach('image', image, 'frame.jpg');
const code = (res) => res.body.error?.code;
const detail = async (id = sessionId) => (await faculty.get(`/api/faculty/sessions/${id}`)).body;
const recordOf = (student, id = sessionId) => app.queryOne('SELECT * FROM attendance_records WHERE session_id = ? AND student_id = ?', [id, student.user.id]);
const images = async () => (await fs.readdir(path.join(app.storageDir, 'captures')).catch(() => [])).length;

before(async () => {
  app = await startTestApp('checkin');
  [admin, faculty, otherFaculty, krish, ananya, dev, farhan] = await Promise.all(
    ['admin', 'meera.krishnan', 'arjun.sethi', 'krish.tanwar', 'ananya.iyer', 'dev.malhotra', 'farhan.ali'].map(app.signIn),
  );
  const classes = (await faculty.get('/api/faculty/classes')).body;
  classId = classes.find((item) => item.subjectCode === 'CS251' && item.sectionName === 'A').id;
  for (const [student, person] of [[krish, 'one'], [ananya, 'two']]) {
    await student.post('/api/student/face-consent');
    for (const variant of [0, 1, 2]) {
      const res = await admin.post(`/api/admin/students/${student.user.id}/face`).attach('image', await face(person, variant), 'frame.jpg');
      assert.equal(res.status, 201);
    }
  }
  sessionId = await startSession();
});
after(() => app.stop());

test('only the assigned faculty member can show a code', async () => {
  assert.equal((await otherFaculty.post(`/api/faculty/sessions/${sessionId}/qr`)).status, 403);
  assert.equal((await krish.post(`/api/faculty/sessions/${sessionId}/qr`)).status, 403);
  assert.equal((await app.client().post(`/api/faculty/sessions/${sessionId}/qr`)).status, 401);
  const res = await faculty.post(`/api/faculty/sessions/${sessionId}/qr`);
  assert.equal(res.status, 201);
  assert.deepEqual(Object.keys(res.body).sort(), ['refreshSeconds', 'token']);
  assert.equal(res.body.refreshSeconds, 30);
  assert.notEqual(await issue(), res.body.token);
});

test('codes are random, stored as a hash and expire after about 30 seconds', async () => {
  const token = await issue();
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  const rows = await app.query('SELECT token_hash, TIMESTAMPDIFF(SECOND, NOW(3), expires_at) AS life FROM session_qr_tokens');
  assert.ok(rows.every((row) => row.token_hash !== token && row.life > 25 && row.life <= 35));
});

test('invalid and expired codes are rejected', async () => {
  assert.equal(code(await scan(krish, 'made-up-code')), 'QR_INVALID');
  assert.equal(code(await scan(krish, '')), 'VALIDATION_ERROR');
  const token = await issue();
  await app.query('UPDATE session_qr_tokens SET expires_at = NOW(3) - INTERVAL 1 SECOND');
  await issue(); // the next code must not turn "expired" into "invalid"
  const res = await scan(krish, token);
  assert.deepEqual([res.status, code(res)], [410, 'QR_EXPIRED']);
});

test('a face alone is not enough: the code must be scanned first', async () => {
  assert.equal((await verify(krish, await face('one', 3))).status, 403);
  assert.equal(await recordOf(krish), null);
});

test('students of another class, and students without an enrolled face, are refused', async () => {
  const token = await issue();
  assert.equal((await scan(farhan, token)).status, 403);
  assert.equal((await verify(farhan, await face('one'))).status, 403);
  assert.equal(code(await scan(dev, token)), 'FACE_NOT_ENROLLED');
  assert.equal((await scan(faculty, token)).status, 403, 'only students check in');
});

test('scanning alone does not mark attendance, and faculty see who is waiting', async () => {
  const res = await scan(krish, await issue());
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.lecture.subjectCode, 'CS251');
  assert.equal(await recordOf(krish), null);
  const row = (await detail()).roster.find((item) => item.studentId === krish.user.id);
  assert.ok(row.scannedAt);
  assert.equal(row.status, null);
});

test('another person cannot check in with this account, even a classmate', async () => {
  const stranger = await verify(krish, await face('three'));
  assert.equal(stranger.body.outcome, 'no_match');
  assert.equal(stranger.body.attemptsLeft, 4);
  assert.equal(stranger.body.distance, undefined, 'the match distance is not disclosed');
  const classmate = await krish.post(`/api/student/check-in/${sessionId}/verify`)
    .field('studentId', String(ananya.user.id)).attach('image', await face('two', 3), 'frame.jpg');
  assert.equal(classmate.body.outcome, 'no_match', 'a student ID in the request is ignored');
  assert.equal(await recordOf(krish), null);
  assert.equal(await recordOf(ananya), null);

  const { captures, roster } = await detail();
  assert.equal(captures.filter((item) => item.reviewStatus === 'pending').length, 1, 'only the latest failure waits for review');
  assert.equal(captures[0].isSelf, 1);
  assert.equal(roster.find((item) => item.studentId === krish.user.id).failedAttempts, 2);
  assert.equal(await images(), 1);
});

test('a frame without a face does not use up an attempt', async () => {
  const res = await verify(krish, await blankImage());
  assert.deepEqual([res.body.outcome, res.body.attemptsLeft], ['no_face', 3]);
});

test('the right face marks the student present, once, even with simultaneous requests', async () => {
  const image = await face('one', 3);
  const results = await Promise.all([verify(krish, image), verify(krish, image), verify(krish, image)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 409, 409]);
  const ok = results.find((res) => res.status === 200).body;
  assert.equal(ok.outcome, 'matched');
  assert.equal(ok.lecture.subjectName, 'Database Management Systems');
  const record = await recordOf(krish);
  assert.deepEqual([record.status, record.method, record.marked_by], ['present', 'self', krish.user.id]);
  const { total } = await app.queryOne('SELECT COUNT(*) AS total FROM attendance_records WHERE session_id = ?', [sessionId]);
  assert.equal(total, 1);
  assert.equal(await images(), 0, 'no picture is kept after a successful check-in');
  assert.equal(code(await scan(krish, await issue())), 'ALREADY_MARKED');
  assert.equal(code(await verify(krish, image)), 'ALREADY_MARKED');
});

test('faculty see the check-in, and their own camera recognises it as a duplicate', async () => {
  const { roster, captures } = await detail();
  assert.equal(roster.find((item) => item.studentId === krish.user.id).method, 'self');
  assert.equal(captures.filter((item) => item.reviewStatus === 'pending').length, 0);
  const camera = await faculty.post(`/api/faculty/sessions/${sessionId}/verify`).attach('image', await face('one', 1), 'frame.jpg');
  assert.equal(camera.body.outcome, 'duplicate');
  const state = (await krish.get('/api/student/check-in')).body;
  assert.deepEqual([state.ready, state.open.length, state.open[0].subjectCode], [true, 1, 'CS251']);
});

test('the check-in window closes after a few minutes', async () => {
  await scan(ananya, await issue());
  await app.query('UPDATE self_check_ins SET expires_at = NOW(3) - INTERVAL 1 SECOND WHERE student_id = ?', [ananya.user.id]);
  assert.equal(code(await verify(ananya, await face('two', 3))), 'CHECK_IN_EXPIRED');
});

test('five failed matches lock self check-in, and faculty can still decide', async () => {
  await scan(ananya, await issue());
  const wrong = await face('three');
  for (let left = 4; left >= 0; left -= 1) assert.equal((await verify(ananya, wrong)).body.attemptsLeft, left);
  assert.equal(code(await verify(ananya, await face('two', 3))), 'TOO_MANY_ATTEMPTS');
  assert.equal(code(await scan(ananya, await issue())), 'TOO_MANY_ATTEMPTS');
  const pending = (await detail()).captures.find((item) => item.reviewStatus === 'pending');
  const review = await faculty.post(`/api/faculty/verifications/${pending.id}/review`)
    .send({ action: 'approve', studentId: ananya.user.id, reason: 'Checked in person' });
  assert.equal(review.status, 204);
  assert.equal((await recordOf(ananya)).method, 'manual');
});

test('closing updates the percentage, subject totals and history', async () => {
  const summary = async () => (await krish.get('/api/student/summary')).body;
  const subject = (data) => data.subjects.find((item) => item.subjectCode === 'CS251');
  const previous = await summary();
  const late = await issue();
  assert.equal((await faculty.post(`/api/faculty/sessions/${sessionId}/close`).send({})).status, 200);

  const next = await summary();
  assert.deepEqual([next.overall.total, next.overall.present], [previous.overall.total + 1, previous.overall.present + 1]);
  assert.deepEqual([subject(next).total, subject(next).present], [subject(previous).total + 1, subject(previous).present + 1]);
  assert.equal(next.overall.percentage, Math.round((next.overall.present / next.overall.total) * 1000) / 10);
  const [latest] = (await krish.get('/api/student/attendance')).body.items;
  assert.deepEqual([latest.sessionId, latest.status, latest.method], [sessionId, 'present', 'self']);
  assert.deepEqual((await krish.get('/api/student/check-in')).body.open, []);

  assert.equal((await scan(ananya, late)).status, 400, 'codes are deleted when the session closes');
  assert.equal((await faculty.post(`/api/faculty/sessions/${sessionId}/qr`)).status, 409);
  const overview = (await admin.get('/api/admin/overview')).body.overall;
  assert.equal(overview.byFace, 1);
});

test('nobody can check in after the session ends, even with an open window', async () => {
  const id = await startSession();
  await scan(krish, await issue(id));
  await faculty.post(`/api/faculty/sessions/${id}/close`).send({});
  assert.equal(code(await verify(krish, await face('one', 3), id)), 'SESSION_ENDED');
  assert.equal((await recordOf(krish, id)).status, 'absent');
});

test('a student cannot overrule an absence recorded by faculty', async () => {
  const id = await startSession();
  await scan(krish, await issue(id));
  await faculty.put(`/api/faculty/sessions/${id}/records/${krish.user.id}`).send({ status: 'absent', reason: 'Left the room' });
  assert.equal(code(await verify(krish, await face('one', 3), id)), 'MARKED_BY_FACULTY');
  assert.equal((await recordOf(krish, id)).status, 'absent');
  await faculty.post(`/api/faculty/sessions/${id}/cancel`);
});

test('check-in stops when the student withdraws consent', async () => {
  const id = await startSession();
  const token = await issue(id);
  await scan(krish, token);
  await krish.delete('/api/student/face-consent');
  const before = await images();
  assert.equal(code(await verify(krish, await face('one', 3), id)), 'FACE_NOT_ENROLLED');
  assert.equal(await images(), before, 'no picture is stored without consent');
  assert.equal(code(await scan(krish, token)), 'FACE_NOT_ENROLLED');
  assert.equal(await recordOf(krish, id), null);
});
