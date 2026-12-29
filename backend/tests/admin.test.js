import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PASSWORD, startTestApp } from './helpers/testApp.js';

let app, admin, sections, assignments;
before(async () => {
  app = await startTestApp('admin');
  admin = await app.signIn('admin');
  sections = (await admin.get('/api/admin/sections')).body;
  assignments = (await admin.get('/api/admin/assignments')).body;
});
after(() => app.stop());

const currentSection = (name) => sections.find((item) => item.semesterName === 'Semester 4' && item.name === name);
const classOf = (code, section) => assignments.find((item) => item.subjectCode === code && item.sectionName === section);

test('creates, edits, moves and finds a student', async () => {
  const student = {
    role: 'student', fullName: 'Leela Test', email: 'leela@campusledger.test', password: 'Welcome@123',
    rollNumber: 'CS25A099', sectionId: currentSection('A').id, admissionYear: 2025,
  };
  const created = await admin.post('/api/admin/users').send(student);
  assert.equal(created.status, 201);
  assert.ok(!JSON.stringify(created.body).includes('password'));
  assert.equal((await admin.post('/api/admin/users').send(student)).status, 409);
  assert.equal((await admin.post('/api/admin/users').send({ ...student, email: 'bad' })).status, 400);

  const classIds = async () => (await app.query('SELECT assignment_id FROM student_subject_enrolments WHERE student_id = ?', [created.body.id]))
    .map((row) => row.assignment_id).sort();
  const idsFor = (name) => assignments.filter((item) => item.sectionId === currentSection(name).id).map((item) => item.id).sort();
  assert.deepEqual(await classIds(), idsFor('A'));

  const { password, ...withoutPassword } = student;
  const moved = await admin.put(`/api/admin/users/${created.body.id}`).send({ ...withoutPassword, fullName: 'Leela Moved', sectionId: currentSection('B').id });
  assert.equal(moved.body.fullName, 'Leela Moved');
  assert.deepEqual(await classIds(), idsFor('B'));
  const login = await app.client().post('/api/auth/login').send({ email: student.email, password });
  assert.equal(login.status, 200, 'the password is unchanged when left blank');

  const search = (await admin.get('/api/admin/users').query({ role: 'student', search: '099' })).body;
  assert.equal(search.total, 1);
  assert.equal((await admin.get('/api/admin/users').query({ role: 'student', search: '%' })).body.total, 0);
});

test('manages courses, semesters, sections and subjects', async () => {
  const course = (await admin.post('/api/admin/courses').send({ code: 'BTME', name: 'Mechanical' })).body;
  assert.equal((await admin.put(`/api/admin/courses/${course.id}`).send({ code: 'BTME', name: 'Mechanical Engineering' })).status, 200);
  const range = { startDate: '2027-07-01', endDate: '2027-12-15' };
  assert.equal((await admin.post('/api/admin/semesters').send({ name: 'Bad', startDate: range.endDate, endDate: range.startDate })).status, 400);
  const semester = (await admin.post('/api/admin/semesters').send({ name: 'Semester 5', ...range, isCurrent: true })).body;
  const semesters = (await admin.get('/api/admin/semesters')).body;
  assert.deepEqual(semesters.filter((item) => item.isCurrent).map((item) => item.name), ['Semester 5']);
  assert.equal((await admin.post('/api/admin/sections').send({ courseId: course.id, semesterId: semester.id, studyYear: 1, name: 'A' })).status, 201);
  const subject = (await admin.post('/api/admin/subjects').send({ courseId: course.id, code: 'ME101', name: 'Statics', credits: 3 })).body;
  assert.equal((await admin.delete(`/api/admin/courses/${course.id}`)).status, 409, 'in use');
  assert.equal((await admin.delete(`/api/admin/subjects/${subject.id}`)).status, 204);
  assert.equal((await admin.delete(`/api/admin/subjects/${subject.id}`)).status, 404);
});

test('creates a class, enrols its section and reassigns faculty', async () => {
  const courseId = sections[0].courseId;
  const subject = (await admin.post('/api/admin/subjects').send({ courseId, code: 'CS299', name: 'Seminar', credits: 1 })).body;
  const faculty = (await admin.get('/api/admin/users?role=faculty')).body.items;
  const created = await admin.post('/api/admin/assignments').send({ facultyId: faculty[0].id, subjectId: subject.id, sectionId: currentSection('B').id });
  assert.equal(created.status, 201);
  const url = `/api/admin/assignments/${created.body.id}`;
  const students = (await admin.get(`${url}/students`)).body;
  assert.ok(students.length >= 10);
  assert.equal((await admin.delete(`${url}/students/${students[0].studentId}`)).status, 204);
  assert.equal((await admin.post(`${url}/students`).send({ rollNumber: students[0].rollNumber })).status, 204);
  assert.equal((await admin.post(`${url}/students`).send({ rollNumber: 'NOPE' })).status, 404);
  assert.equal((await admin.put(`${url}/faculty`).send({ facultyId: faculty[1].id })).status, 204);
  assert.equal((await admin.delete(url)).status, 204);
  assert.equal((await admin.delete(`/api/admin/assignments/${classOf('CS251', 'A').id}`)).status, 409, 'has history');
});

test('timetable changes reject clashes and keep history', async () => {
  const slot = (code, section, extra) => ({ assignmentId: classOf(code, section).id, dayOfWeek: 0, startTime: '09:30', endTime: '10:30', room: 'Lab 1', ...extra });
  const post = (body) => admin.post('/api/admin/schedules').send(body);
  assert.match((await post(slot('CS252', 'A'))).body.error.message, /section/);
  assert.match((await post(slot('CS251', 'B'))).body.error.message, /faculty member/);
  assert.match((await post(slot('CS252', 'B', { room: 'Room 204' }))).body.error.message, /Room 204/);
  assert.equal((await post(slot('CS252', 'A', { endTime: '09:00' }))).status, 400);
  const created = await post(slot('CS252', 'A', { dayOfWeek: 6 }));
  assert.equal(created.status, 201);
  assert.equal((await admin.put(`/api/admin/schedules/${created.body.id}`).send(slot('CS252', 'A', { dayOfWeek: 6, startTime: '11:00', endTime: '12:00' }))).status, 204);
  assert.equal((await admin.delete(`/api/admin/schedules/${created.body.id}`)).status, 204);

  const used = await app.queryOne('SELECT schedule_id AS id FROM attendance_sessions LIMIT 1');
  assert.equal((await admin.delete(`/api/admin/schedules/${used.id}`)).status, 204);
  assert.equal((await app.queryOne('SELECT is_active FROM class_schedules WHERE id = ?', [used.id])).is_active, 0);
});

test('overview totals and session filters agree with the data', async () => {
  const overview = (await admin.get('/api/admin/overview')).body;
  const raw = await app.queryOne("SELECT COUNT(*) AS total, SUM(status = 'present') AS present FROM attendance_records");
  assert.equal(overview.overall.total, raw.total);
  assert.equal(overview.overall.present, raw.present);
  assert.equal(overview.sections.reduce((sum, row) => sum + row.total, 0), raw.total);
  const assignmentId = classOf('CS251', 'A').id;
  const list = (await admin.get('/api/admin/sessions').query({ assignmentId, limit: 5 })).body;
  assert.equal(list.items.length, 5);
  assert.ok(list.items.every((item) => item.assignmentId === assignmentId && item.total === 12));
});

test('faculty statistics cover their own classes only', async () => {
  const faculty = await app.signIn('meera.krishnan');
  const stats = (await faculty.get(`/api/faculty/classes/${classOf('CS251', 'A').id}/statistics`)).body;
  assert.equal(stats.students.length, 12);
  assert.ok(stats.trend.length > 0 && stats.trend.every((row) => row.total === 12));
  const history = await faculty.get(`/api/faculty/classes/${classOf('CS251', 'A').id}/students/${stats.students[0].studentId}`);
  assert.equal(history.body.length, stats.students[0].total);
  assert.equal((await faculty.get(`/api/faculty/classes/${classOf('CS252', 'A').id}/statistics`)).status, 403);
  const schedule = (await faculty.get('/api/faculty/schedule')).body;
  assert.ok(schedule.week.every((slot) => slot.facultyId === faculty.user.id));
});

test('settings are validated and saved', async () => {
  assert.equal((await admin.patch('/api/admin/settings').send({ face_match_threshold: 0.9 })).status, 400);
  const res = await admin.patch('/api/admin/settings').send({ minimum_attendance_percent: 80 });
  assert.equal(res.body.minimum_attendance_percent, 80);
  assert.equal(res.body.face_match_threshold, 0.42);
});
