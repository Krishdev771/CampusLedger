// Attendance figures for faculty and administrators, from closed sessions only.
import { query, queryOne } from '../config/database.js';
import { forbidden, notFound } from '../utils/errors.js';
import { percent } from '../utils/percent.js';
import { getSettings } from './settings.service.js';

const withPercentage = (rows) => rows.map((row) => ({ ...row, percentage: percent(row.present, row.total) }));

export async function getFacultyClasses(facultyId) {
  return withPercentage(await query(
    `SELECT a.id, sub.id AS subjectId, sub.code AS subjectCode, sub.name AS subjectName, c.code AS courseCode,
            sec.id AS sectionId, sec.name AS sectionName, sec.study_year AS studyYear,
            sem.id AS semesterId, sem.name AS semesterName, CURDATE() BETWEEN sem.start_date AND sem.end_date AS isRunning,
            (SELECT COUNT(*) FROM student_subject_enrolments e WHERE e.assignment_id = a.id) AS students,
            (SELECT COUNT(*) FROM attendance_sessions s WHERE s.assignment_id = a.id AND s.status = 'closed') AS sessions,
            (SELECT s.id FROM attendance_sessions s WHERE s.active_key = a.id) AS activeSessionId,
            COUNT(ss.id) AS total, COALESCE(SUM(ss.id IS NOT NULL AND r.status = 'present'), 0) AS present
     FROM faculty_subject_assignments a
     JOIN subjects sub ON sub.id = a.subject_id JOIN sections sec ON sec.id = a.section_id
     JOIN courses c ON c.id = sec.course_id JOIN semesters sem ON sem.id = sec.semester_id
     LEFT JOIN (attendance_sessions ss JOIN attendance_records r ON r.session_id = ss.id)
       ON ss.assignment_id = a.id AND ss.status = 'closed'
     WHERE a.faculty_id = ? GROUP BY a.id ORDER BY sem.start_date DESC, sub.code, sec.name`, [facultyId],
  ));
}

async function assertOwnsClass(facultyId, assignmentId) {
  const row = await queryOne('SELECT faculty_id FROM faculty_subject_assignments WHERE id = ?', [assignmentId]);
  if (!row) throw notFound('Class not found.');
  if (row.faculty_id !== facultyId) throw forbidden('This class is not assigned to you.');
}

export async function getClassStatistics(facultyId, assignmentId) {
  await assertOwnsClass(facultyId, assignmentId);
  const [students, trend, settings] = await Promise.all([
    query(
      `SELECT st.user_id AS studentId, st.roll_number AS rollNumber, u.full_name AS fullName,
              COUNT(ss.id) AS total, COALESCE(SUM(ss.id IS NOT NULL AND r.status = 'present'), 0) AS present,
              (SELECT COUNT(*) FROM face_templates t WHERE t.student_id = st.user_id) AS faceSamples
       FROM student_subject_enrolments e
       JOIN students st ON st.user_id = e.student_id JOIN users u ON u.id = st.user_id
       LEFT JOIN (attendance_sessions ss JOIN attendance_records r ON r.session_id = ss.id)
         ON ss.assignment_id = e.assignment_id AND ss.status = 'closed' AND r.student_id = e.student_id
       WHERE e.assignment_id = ? GROUP BY st.user_id ORDER BY st.roll_number`, [assignmentId],
    ),
    query(
      `SELECT * FROM (
         SELECT ss.id AS sessionId, ss.session_date AS date, COUNT(*) AS total, SUM(r.status = 'present') AS present
         FROM attendance_sessions ss JOIN attendance_records r ON r.session_id = ss.id
         WHERE ss.assignment_id = ? AND ss.status = 'closed'
         GROUP BY ss.id ORDER BY ss.session_date DESC, ss.id DESC LIMIT 20) AS recent
       ORDER BY date, sessionId`, [assignmentId],
    ),
    getSettings(),
  ]);
  return { minimumPercentage: settings.minimum_attendance_percent, students: withPercentage(students), trend: withPercentage(trend) };
}

/** One student's records, limited to a class the faculty member teaches. */
export async function getStudentInClass(facultyId, assignmentId, studentId) {
  await assertOwnsClass(facultyId, assignmentId);
  return query(
    `SELECT ss.id AS sessionId, ss.session_date AS sessionDate, ss.started_at AS startedAt, ss.topic, r.status, r.method
     FROM attendance_records r JOIN attendance_sessions ss ON ss.id = r.session_id
     WHERE ss.assignment_id = ? AND ss.status = 'closed' AND r.student_id = ?
     ORDER BY ss.session_date DESC, ss.id DESC`, [assignmentId, studentId],
  );
}

export async function getPlatformOverview(semesterId = null) {
  const scope = `
    FROM attendance_records r
    JOIN attendance_sessions ss ON ss.id = r.session_id AND ss.status = 'closed'
    JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
    JOIN subjects sub ON sub.id = a.subject_id
    JOIN sections sec ON sec.id = a.section_id
    JOIN courses c ON c.id = sec.course_id
    WHERE (? IS NULL OR sec.semester_id = ?)`;
  const params = [semesterId, semesterId];
  const settings = await getSettings();
  const minimum = settings.minimum_attendance_percent;
  const [counts, overall, daily, subjects, sections, lowAttendance] = await Promise.all([
    queryOne(
      `SELECT (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = 1) AS students,
              (SELECT COUNT(*) FROM users WHERE role = 'faculty' AND is_active = 1) AS faculty,
              (SELECT COUNT(*) FROM faculty_subject_assignments a JOIN sections sec ON sec.id = a.section_id
               WHERE ? IS NULL OR sec.semester_id = ?) AS classes,
              (SELECT COUNT(*) FROM attendance_sessions WHERE status = 'active') AS activeSessions,
              (SELECT COUNT(*) FROM students st JOIN users u ON u.id = st.user_id AND u.is_active = 1
               WHERE (SELECT COUNT(*) FROM face_templates t WHERE t.student_id = st.user_id) >= 3) AS faceEnrolled`, params,
    ),
    queryOne(
      `SELECT COUNT(*) AS total, COALESCE(SUM(r.status = 'present'), 0) AS present, COUNT(DISTINCT ss.id) AS sessions,
              COALESCE(SUM(r.method IN ('face', 'self')), 0) AS byFace, COALESCE(SUM(r.method = 'manual' AND r.status = 'present'), 0) AS byManual ${scope}`, params,
    ),
    query(
      `SELECT * FROM (SELECT ss.session_date AS date, COUNT(*) AS total, SUM(r.status = 'present') AS present ${scope}
       GROUP BY ss.session_date ORDER BY ss.session_date DESC LIMIT 20) AS recent ORDER BY date`, params,
    ),
    query(
      `SELECT sub.id, sub.code, sub.name, COUNT(*) AS total, SUM(r.status = 'present') AS present ${scope}
       GROUP BY sub.id ORDER BY sub.code`, params,
    ),
    query(
      `SELECT sec.id, c.code AS courseCode, sec.study_year AS studyYear, sec.name, COUNT(*) AS total, SUM(r.status = 'present') AS present ${scope}
       GROUP BY sec.id ORDER BY c.code, sec.study_year, sec.name`, params,
    ),
    query(
      `SELECT st.user_id AS studentId, st.roll_number AS rollNumber, u.full_name AS fullName, t.total, t.present
       FROM (SELECT r.student_id, COUNT(*) AS total, SUM(r.status = 'present') AS present ${scope} GROUP BY r.student_id) AS t
       JOIN students st ON st.user_id = t.student_id JOIN users u ON u.id = st.user_id AND u.is_active = 1
       WHERE t.present * 100 < t.total * ? ORDER BY t.present / t.total, st.roll_number LIMIT 10`, [...params, minimum],
    ),
  ]);
  return {
    minimumPercentage: minimum,
    counts,
    overall: { ...overall, percentage: percent(overall.present, overall.total) },
    daily: withPercentage(daily),
    subjects: withPercentage(subjects),
    sections: withPercentage(sections),
    lowAttendance: withPercentage(lowAttendance),
  };
}
