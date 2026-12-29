// Classes (faculty-subject assignments) and the students enrolled in them.
import { query, queryOne, transaction } from '../config/database.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';

export const listAssignments = (semesterId = null) => query(
  `SELECT a.id, a.faculty_id AS facultyId, a.subject_id AS subjectId, a.section_id AS sectionId,
          u.full_name AS facultyName, sub.code AS subjectCode, sub.name AS subjectName,
          c.code AS courseCode, sec.study_year AS studyYear, sec.name AS sectionName,
          sem.id AS semesterId, sem.name AS semesterName,
          (SELECT COUNT(*) FROM student_subject_enrolments e WHERE e.assignment_id = a.id) AS students,
          (SELECT COUNT(*) FROM class_schedules sch WHERE sch.assignment_id = a.id AND sch.is_active = 1) AS slots
   FROM faculty_subject_assignments a
   JOIN users u ON u.id = a.faculty_id JOIN subjects sub ON sub.id = a.subject_id
   JOIN sections sec ON sec.id = a.section_id JOIN courses c ON c.id = sec.course_id
   JOIN semesters sem ON sem.id = sec.semester_id
   WHERE ? IS NULL OR sem.id = ? ORDER BY sem.start_date DESC, c.code, sec.study_year, sec.name, sub.code`,
  [semesterId, semesterId],
);

async function assertActiveFaculty(facultyId, conn) {
  const row = await queryOne("SELECT 1 FROM users WHERE id = ? AND role = 'faculty' AND is_active = 1", [facultyId], conn);
  if (!row) throw badRequest('Select an active faculty member.');
}

/** Creates a class and enrols every student of the section in it. */
export const createAssignment = ({ facultyId, subjectId, sectionId }) => transaction(async (conn) => {
  await assertActiveFaculty(facultyId, conn);
  const match = await queryOne(
    'SELECT sub.course_id = sec.course_id AS same FROM subjects sub JOIN sections sec ON sec.id = ? WHERE sub.id = ?', [sectionId, subjectId], conn,
  );
  if (!match) throw badRequest('The selected subject or section does not exist.');
  if (!match.same) throw badRequest('The subject and the section belong to different courses.');
  const { insertId } = await query(
    'INSERT INTO faculty_subject_assignments (faculty_id, subject_id, section_id) VALUES (?, ?, ?)', [facultyId, subjectId, sectionId], conn,
  );
  await query(
    `INSERT INTO student_subject_enrolments (assignment_id, student_id)
     SELECT ?, st.user_id FROM students st JOIN users u ON u.id = st.user_id WHERE st.section_id = ? AND u.is_active = 1`, [insertId, sectionId], conn,
  );
  return insertId;
});

/** Hands a class to another faculty member, if their timetable is free. */
export const reassignFaculty = (id, facultyId) => transaction(async (conn) => {
  await assertActiveFaculty(facultyId, conn);
  const current = await queryOne('SELECT id FROM faculty_subject_assignments WHERE id = ? FOR UPDATE', [id], conn);
  if (!current) throw notFound('Class not found.');
  const active = await queryOne('SELECT 1 FROM attendance_sessions WHERE active_key = ?', [id], conn);
  if (active) throw conflict('This class has an active attendance session. Close it first.');
  const clash = await queryOne(
    `SELECT sub.code FROM class_schedules mine
     JOIN class_schedules other ON other.day_of_week = mine.day_of_week AND other.is_active = 1
       AND other.start_time < mine.end_time AND other.end_time > mine.start_time AND other.assignment_id <> mine.assignment_id
     JOIN faculty_subject_assignments oa ON oa.id = other.assignment_id AND oa.faculty_id = ?
     JOIN subjects sub ON sub.id = oa.subject_id
     JOIN sections os ON os.id = oa.section_id JOIN semesters osem ON osem.id = os.semester_id
     JOIN faculty_subject_assignments ma ON ma.id = mine.assignment_id
     JOIN sections ms ON ms.id = ma.section_id JOIN semesters msem ON msem.id = ms.semester_id
     WHERE mine.assignment_id = ? AND mine.is_active = 1
       AND osem.start_date <= msem.end_date AND osem.end_date >= msem.start_date LIMIT 1`, [facultyId, id], conn,
  );
  if (clash) throw conflict(`This faculty member already teaches ${clash.code} at the same time.`, 'SCHEDULE_CLASH');
  await query('UPDATE faculty_subject_assignments SET faculty_id = ? WHERE id = ?', [facultyId, id], conn);
});

export const deleteAssignment = (id) => transaction(async (conn) => {
  const used = await queryOne('SELECT 1 FROM attendance_sessions WHERE assignment_id = ? LIMIT 1', [id], conn);
  if (used) throw conflict('This class has attendance history and cannot be deleted.', 'IN_USE');
  await query('DELETE FROM class_schedules WHERE assignment_id = ?', [id], conn);
  const result = await query('DELETE FROM faculty_subject_assignments WHERE id = ?', [id], conn);
  if (!result.affectedRows) throw notFound('Class not found.');
});

export const listEnrolments = (assignmentId) => query(
  `SELECT st.user_id AS studentId, st.roll_number AS rollNumber, u.full_name AS fullName, u.is_active AS isActive
   FROM student_subject_enrolments e JOIN students st ON st.user_id = e.student_id JOIN users u ON u.id = st.user_id
   WHERE e.assignment_id = ? ORDER BY st.roll_number`, [assignmentId],
);

export async function enrolByRollNumber(assignmentId, rollNumber) {
  const student = await queryOne(
    'SELECT st.user_id FROM students st JOIN users u ON u.id = st.user_id WHERE st.roll_number = ? AND u.is_active = 1', [rollNumber],
  );
  if (!student) throw notFound('No active student has this roll number.');
  await query('INSERT INTO student_subject_enrolments (assignment_id, student_id) VALUES (?, ?)', [assignmentId, student.user_id]);
}

export async function removeEnrolment(assignmentId, studentId) {
  const result = await query('DELETE FROM student_subject_enrolments WHERE assignment_id = ? AND student_id = ?', [assignmentId, studentId]);
  if (!result.affectedRows) throw notFound('This student is not enrolled in the class.');
}
