import { query, queryOne, transaction } from '../config/database.js';
import { conflict, notFound } from '../utils/errors.js';

const SCHEDULE_SELECT = `
  SELECT sch.id, sch.assignment_id AS assignmentId, sch.day_of_week AS dayOfWeek,
         sch.start_time AS startTime, sch.end_time AS endTime, sch.room,
         sub.code AS subjectCode, sub.name AS subjectName, c.code AS courseCode,
         sec.id AS sectionId, sec.name AS sectionName, sec.study_year AS studyYear,
         sem.id AS semesterId, sem.name AS semesterName, sem.start_date AS semesterStart, sem.end_date AS semesterEnd,
         a.faculty_id AS facultyId, u.full_name AS facultyName
  FROM class_schedules sch
  JOIN faculty_subject_assignments a ON a.id = sch.assignment_id
  JOIN subjects sub ON sub.id = a.subject_id
  JOIN sections sec ON sec.id = a.section_id
  JOIN courses c ON c.id = sec.course_id
  JOIN semesters sem ON sem.id = sec.semester_id
  JOIN users u ON u.id = a.faculty_id
  WHERE sch.is_active = 1`;
const ORDER = ' ORDER BY sch.day_of_week, sch.start_time';

export const listSchedules = ({ semesterId, assignmentId }) => query(
  `${SCHEDULE_SELECT} AND (? IS NULL OR sem.id = ?) AND (? IS NULL OR a.id = ?)${ORDER}`,
  [semesterId ?? null, semesterId ?? null, assignmentId ?? null, assignmentId ?? null],
);

export const listFacultySchedule = (facultyId) => query(
  `${SCHEDULE_SELECT} AND a.faculty_id = ? AND sem.end_date >= CURDATE()${ORDER}`, [facultyId],
);

const listStudentSchedule = (studentId) => query(
  `${SCHEDULE_SELECT} AND sem.end_date >= CURDATE()
     AND EXISTS (SELECT 1 FROM student_subject_enrolments e WHERE e.assignment_id = a.id AND e.student_id = ?)${ORDER}`, [studentId],
);

/** Expands weekly slots into dated classes, skipping those already over. */
export function expandOccurrences(slots, { today, now, days }) {
  const occurrences = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    const iso = date.toISOString().slice(0, 10);
    const weekday = (date.getUTCDay() + 6) % 7;
    for (const slot of slots) {
      const inSemester = iso >= slot.semesterStart && iso <= slot.semesterEnd;
      const isOver = offset === 0 && slot.endTime <= now;
      if (slot.dayOfWeek === weekday && inSemester && !isOver) occurrences.push({ ...slot, date: iso });
    }
  }
  return occurrences;
}

export async function getStudentUpcoming(studentId, days = 7) {
  const clock = await queryOne('SELECT CURDATE() AS today, CURTIME() AS now');
  return expandOccurrences(await listStudentSchedule(studentId), { ...clock, days });
}

/** Today's classes of a faculty member with the state of their sessions. */
export const getFacultyToday = (facultyId) => query(
  `SELECT slot.*, ss.id AS sessionId, ss.status AS sessionStatus
   FROM (${SCHEDULE_SELECT} AND a.faculty_id = ? AND sch.day_of_week = WEEKDAY(CURDATE())
         AND CURDATE() BETWEEN sem.start_date AND sem.end_date) AS slot
   LEFT JOIN attendance_sessions ss
     ON ss.schedule_id = slot.id AND ss.session_date = CURDATE() AND ss.status <> 'cancelled'
   ORDER BY slot.startTime`, [facultyId],
);

/** Rejects a slot when the section, the teacher or the room is already busy. */
async function assertNoClash(conn, { assignmentId, dayOfWeek, startTime, endTime, room }, ignoreId = 0) {
  const target = await queryOne(
    `SELECT a.faculty_id, a.section_id, sem.id AS semester_id, sem.start_date, sem.end_date
     FROM faculty_subject_assignments a JOIN sections sec ON sec.id = a.section_id
     JOIN semesters sem ON sem.id = sec.semester_id WHERE a.id = ?`, [assignmentId], conn,
  );
  if (!target) throw notFound('Class not found.');
  // Locking the semester makes two simultaneous timetable edits take turns.
  await query('SELECT id FROM semesters WHERE id = ? FOR UPDATE', [target.semester_id], conn);
  const clash = await queryOne(
    `SELECT a.faculty_id, a.section_id, sch.room, sub.code
     FROM class_schedules sch
     JOIN faculty_subject_assignments a ON a.id = sch.assignment_id
     JOIN subjects sub ON sub.id = a.subject_id
     JOIN sections sec ON sec.id = a.section_id
     JOIN semesters sem ON sem.id = sec.semester_id
     WHERE sch.is_active = 1 AND sch.id <> ? AND sch.day_of_week = ?
       AND sch.start_time < ? AND sch.end_time > ?
       AND sem.start_date <= ? AND sem.end_date >= ?
       AND (a.faculty_id = ? OR a.section_id = ? OR sch.room = ?) LIMIT 1`,
    [ignoreId, dayOfWeek, endTime, startTime, target.end_date, target.start_date, target.faculty_id, target.section_id, room], conn,
  );
  if (!clash) return;
  let busy = `Room ${room} is`;
  if (clash.section_id === target.section_id) busy = 'This section is';
  else if (clash.faculty_id === target.faculty_id) busy = 'This faculty member is';
  throw conflict(`${busy} already booked for ${clash.code} at that time.`, 'SCHEDULE_CLASH');
}

export const createSchedule = (data) => transaction(async (conn) => {
  await assertNoClash(conn, data);
  const result = await query(
    'INSERT INTO class_schedules (assignment_id, day_of_week, start_time, end_time, room) VALUES (?, ?, ?, ?, ?)',
    [data.assignmentId, data.dayOfWeek, data.startTime, data.endTime, data.room], conn,
  );
  return result.insertId;
});

export const updateSchedule = (id, data) => transaction(async (conn) => {
  const current = await queryOne('SELECT assignment_id FROM class_schedules WHERE id = ? AND is_active = 1', [id], conn);
  if (!current) throw notFound('Timetable slot not found.');
  if (current.assignment_id !== data.assignmentId) throw conflict('A slot cannot move to another class. Create a new one instead.');
  await assertNoClash(conn, data, id);
  await query('UPDATE class_schedules SET day_of_week = ?, start_time = ?, end_time = ?, room = ? WHERE id = ?', [
    data.dayOfWeek, data.startTime, data.endTime, data.room, id,
  ], conn);
});

/** Slots with recorded sessions are retired instead, to keep their history. */
export async function removeSchedule(id) {
  const used = await queryOne('SELECT 1 FROM attendance_sessions WHERE schedule_id = ? LIMIT 1', [id]);
  const result = await query(
    used ? 'UPDATE class_schedules SET is_active = 0 WHERE id = ?' : 'DELETE FROM class_schedules WHERE id = ?', [id],
  );
  if (!result.affectedRows) throw notFound('Timetable slot not found.');
}
