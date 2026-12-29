// Read-only views for students. Only closed sessions are ever visible here.
import { query, queryOne } from '../config/database.js';
import { forbidden, notFound } from '../utils/errors.js';
import { percent } from '../utils/percent.js';
import { getSettings } from './settings.service.js';

const RECORD_JOINS = `
  FROM attendance_records r
  JOIN attendance_sessions ss ON ss.id = r.session_id AND ss.status = 'closed'
  JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
  JOIN subjects sub ON sub.id = a.subject_id
  JOIN sections sec ON sec.id = a.section_id
  JOIN semesters sem ON sem.id = sec.semester_id
  JOIN users fu ON fu.id = a.faculty_id`;

export async function getProfile(studentId) {
  return queryOne(
    `SELECT u.id, u.full_name AS fullName, u.email, st.roll_number AS rollNumber, st.admission_year AS admissionYear,
            c.code AS courseCode, c.name AS courseName, sec.name AS sectionName, sec.study_year AS studyYear,
            sem.id AS semesterId, sem.name AS semesterName, sem.start_date AS semesterStart, sem.end_date AS semesterEnd
     FROM students st JOIN users u ON u.id = st.user_id
     JOIN sections sec ON sec.id = st.section_id JOIN courses c ON c.id = sec.course_id
     JOIN semesters sem ON sem.id = sec.semester_id
     WHERE st.user_id = ?`, [studentId],
  );
}

/** Classes the student takes or has records in, with attendance totals. */
export async function getSubjects(studentId, semesterId = null) {
  const rows = await query(
    `SELECT a.id AS assignmentId, sub.id AS subjectId, sub.code AS subjectCode, sub.name AS subjectName, sub.credits,
            fu.full_name AS facultyName, sem.id AS semesterId, sem.name AS semesterName,
            COUNT(ss.id) AS total, COALESCE(SUM(ss.id IS NOT NULL AND r.status = 'present'), 0) AS present
     FROM faculty_subject_assignments a
     JOIN subjects sub ON sub.id = a.subject_id
     JOIN sections sec ON sec.id = a.section_id
     JOIN semesters sem ON sem.id = sec.semester_id
     JOIN users fu ON fu.id = a.faculty_id
     LEFT JOIN (attendance_sessions ss JOIN attendance_records r ON r.session_id = ss.id AND r.student_id = ?)
       ON ss.assignment_id = a.id AND ss.status = 'closed'
     LEFT JOIN student_subject_enrolments e ON e.assignment_id = a.id AND e.student_id = ?
     WHERE (e.student_id IS NOT NULL OR ss.id IS NOT NULL) AND (? IS NULL OR sem.id = ?)
     GROUP BY a.id ORDER BY sem.start_date DESC, sub.code`,
    [studentId, studentId, semesterId, semesterId],
  );
  return rows.map((row) => ({ ...row, absent: row.total - row.present, percentage: percent(row.present, row.total) }));
}

export async function getSummary(studentId, semesterId) {
  const [subjects, settings] = await Promise.all([getSubjects(studentId, semesterId), getSettings()]);
  const total = subjects.reduce((sum, subject) => sum + subject.total, 0);
  const present = subjects.reduce((sum, subject) => sum + subject.present, 0);
  return {
    minimumPercentage: settings.minimum_attendance_percent,
    overall: { total, present, absent: total - present, percentage: percent(present, total) },
    subjects,
  };
}

const HISTORY_FILTERS = {
  subjectId: 'a.subject_id = ?',
  semesterId: 'sem.id = ?',
  status: 'r.status = ?',
  from: 'ss.session_date >= ?',
  to: 'ss.session_date <= ?',
};

export async function getHistory(studentId, { page, limit, ...filters }) {
  const active = Object.keys(HISTORY_FILTERS).filter((key) => filters[key] != null);
  const where = ['r.student_id = ?', ...active.map((key) => HISTORY_FILTERS[key])].join(' AND ');
  const values = [studentId, ...active.map((key) => filters[key])];
  const totals = await queryOne(
    `SELECT COUNT(*) AS total, COALESCE(SUM(r.status = 'present'), 0) AS present ${RECORD_JOINS} WHERE ${where}`, values,
  );
  const items = await query(
    `SELECT r.id, ss.id AS sessionId, ss.session_date AS sessionDate, ss.started_at AS startedAt, ss.topic,
            sub.code AS subjectCode, sub.name AS subjectName, fu.full_name AS facultyName, sem.name AS semesterName,
            r.status, r.method
     ${RECORD_JOINS} WHERE ${where} ORDER BY ss.session_date DESC, ss.started_at DESC, ss.id DESC LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit],
  );
  return { items, page, limit, total: totals.total, present: totals.present };
}

export const getSemesters = (studentId) => query(
  `SELECT DISTINCT sem.id, sem.name, sem.start_date AS startDate, sem.is_current AS isCurrent
   FROM semesters sem JOIN sections sec ON sec.semester_id = sem.id
   JOIN faculty_subject_assignments a ON a.section_id = sec.id
   WHERE EXISTS (SELECT 1 FROM student_subject_enrolments e WHERE e.assignment_id = a.id AND e.student_id = ?)
   ORDER BY sem.start_date DESC`, [studentId],
);

async function assertClassMember(studentId, assignmentId) {
  const member = await queryOne(
    `SELECT EXISTS (SELECT 1 FROM student_subject_enrolments WHERE assignment_id = ? AND student_id = ?)
         OR EXISTS (SELECT 1 FROM attendance_records r JOIN attendance_sessions ss ON ss.id = r.session_id
                    WHERE ss.assignment_id = ? AND r.student_id = ?) AS ok`,
    [assignmentId, studentId, assignmentId, studentId],
  );
  if (!member.ok) throw forbidden('You can view attendance only for your own classes.');
}

const LECTURE_SELECT = `
  SELECT ss.id, ss.assignment_id AS assignmentId, ss.session_date AS sessionDate, ss.started_at AS startedAt, ss.topic,
         sub.code AS subjectCode, sub.name AS subjectName, fu.full_name AS facultyName,
         (SELECT COUNT(*) FROM attendance_records r WHERE r.session_id = ss.id AND r.status = 'present') AS present,
         (SELECT COUNT(*) FROM attendance_records r WHERE r.session_id = ss.id) AS enrolled,
         (SELECT r.status FROM attendance_records r WHERE r.session_id = ss.id AND r.student_id = ?) AS myStatus
  FROM attendance_sessions ss
  JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
  JOIN subjects sub ON sub.id = a.subject_id
  JOIN users fu ON fu.id = a.faculty_id
  WHERE ss.status = 'closed'`;

export async function getLectures(studentId, assignmentId, date = null) {
  await assertClassMember(studentId, assignmentId);
  return query(
    `${LECTURE_SELECT} AND ss.assignment_id = ? AND (? IS NULL OR ss.session_date = ?)
     ORDER BY ss.session_date DESC, ss.started_at DESC, ss.id DESC`, [studentId, assignmentId, date, date],
  );
}

/** Names and roll numbers of students confirmed present, and nothing more. */
export async function getClassmates(studentId, sessionId) {
  const lecture = await queryOne(`${LECTURE_SELECT} AND ss.id = ?`, [studentId, sessionId]);
  if (!lecture) throw notFound('No confirmed attendance was found for this lecture.');
  await assertClassMember(studentId, lecture.assignmentId);
  const students = await query(
    `SELECT st.roll_number AS rollNumber, u.full_name AS fullName, st.user_id = ? AS isMe
     FROM attendance_records r JOIN students st ON st.user_id = r.student_id JOIN users u ON u.id = st.user_id
     WHERE r.session_id = ? AND r.status = 'present' ORDER BY st.roll_number`, [studentId, sessionId],
  );
  return { lecture, students };
}
