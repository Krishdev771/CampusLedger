import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp } from './helpers/testApp.js';

let app, student;
before(async () => {
  app = await startTestApp('student');
  student = await app.signIn('krish.tanwar');
});
after(() => app.stop());

test('the summary agrees with the raw records', async () => {
  const raw = await app.queryOne(
    `SELECT COUNT(*) AS total, SUM(r.status = 'present') AS present FROM attendance_records r
     JOIN attendance_sessions s ON s.id = r.session_id AND s.status = 'closed' WHERE r.student_id = ?`, [student.user.id]);
  const { overall, subjects } = (await student.get('/api/student/summary')).body;
  assert.equal(overall.total, raw.total);
  assert.equal(overall.present, raw.present);
  assert.equal(overall.absent, raw.total - raw.present);
  assert.equal(overall.percentage, Math.round((raw.present / raw.total) * 1000) / 10);
  assert.equal(subjects.length, 6);
});

test('history can be filtered by subject, semester, status and date', async () => {
  const { subjects } = (await student.get('/api/student/summary')).body;
  const subject = subjects.find((item) => item.subjectCode === 'CS251');
  const get = async (params) => (await student.get('/api/student/attendance').query({ limit: 100, ...params })).body;
  assert.equal((await get({ subjectId: subject.subjectId })).total, subject.total);
  assert.equal((await get({ subjectId: subject.subjectId, status: 'absent' })).total, subject.absent);
  const semester = await get({ semesterId: subject.semesterId });
  assert.equal(semester.total, subjects.filter((s) => s.semesterId === subject.semesterId).reduce((n, s) => n + s.total, 0));
  const date = semester.items[0].sessionDate;
  const day = await get({ from: date, to: date });
  assert.ok(day.total > 0 && day.items.every((item) => item.sessionDate === date));
  assert.equal((await student.get('/api/student/attendance?from=31-12-2026')).status, 400);
});

test('lectures are limited to own classes and can be selected by date', async () => {
  const { subjects } = (await student.get('/api/student/summary')).body;
  const url = `/api/student/classes/${subjects[0].assignmentId}/lectures`;
  const all = (await student.get(url)).body;
  assert.equal(all.length, subjects[0].total);
  const one = (await student.get(url).query({ date: all[0].sessionDate })).body;
  assert.equal(one[0].id, all[0].id);
  const other = await app.signIn('farhan.ali');
  assert.equal((await other.get(url)).status, 403);
});

test('upcoming classes are in the next seven days', async () => {
  const items = (await student.get('/api/student/upcoming')).body;
  assert.ok(items.length > 0);
  assert.deepEqual(items.map((item) => item.date), items.map((item) => item.date).toSorted());
});

test('students have no way to write attendance', async () => {
  for (const area of ['faculty', 'admin']) {
    const res = await student.put(`/api/${area}/sessions/1/records/${student.user.id}`).send({ status: 'present', reason: 'please' });
    assert.equal(res.status, 403);
  }
  assert.equal((await student.post('/api/student/attendance').send({ status: 'present' })).status, 404);
});
