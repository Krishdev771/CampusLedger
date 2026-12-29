import { query, queryOne, transaction } from '../config/database.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { hashPassword, revokeSessions } from './auth.service.js';

const USER_SELECT = `
  SELECT u.id, u.role, u.full_name AS fullName, u.email, u.is_active AS isActive, u.last_login_at AS lastLoginAt,
         st.roll_number AS rollNumber, st.section_id AS sectionId, st.admission_year AS admissionYear,
         c.code AS courseCode, sec.study_year AS studyYear, sec.name AS sectionName, sem.name AS semesterName,
         f.employee_code AS employeeCode, f.department, f.designation,
         bc.granted_at IS NOT NULL AND bc.withdrawn_at IS NULL AS hasConsent,
         (SELECT COUNT(*) FROM face_templates t WHERE t.student_id = u.id) AS faceSamples
  FROM users u
  LEFT JOIN students st ON st.user_id = u.id
  LEFT JOIN sections sec ON sec.id = st.section_id
  LEFT JOIN courses c ON c.id = sec.course_id
  LEFT JOIN semesters sem ON sem.id = sec.semester_id
  LEFT JOIN faculty f ON f.user_id = u.id
  LEFT JOIN biometric_consents bc ON bc.student_id = u.id`;

export async function listUsers({ role, search, sectionId, isActive, page, limit }) {
  const clauses = ['u.role = ?'];
  const values = [role];
  if (search) {
    const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    clauses.push('(u.full_name LIKE ? OR u.email LIKE ? OR st.roll_number LIKE ? OR f.employee_code LIKE ?)');
    values.push(term, term, term, term);
  }
  if (sectionId) { clauses.push('st.section_id = ?'); values.push(sectionId); }
  if (isActive != null) { clauses.push('u.is_active = ?'); values.push(isActive); }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const { total } = await queryOne(
    `SELECT COUNT(*) AS total FROM users u LEFT JOIN students st ON st.user_id = u.id LEFT JOIN faculty f ON f.user_id = u.id ${where}`, values,
  );
  const items = await query(
    `${USER_SELECT} ${where} ORDER BY COALESCE(st.roll_number, f.employee_code, u.full_name) LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit],
  );
  return { items, total, page, limit };
}

export async function getUser(id) {
  const user = await queryOne(`${USER_SELECT} WHERE u.id = ?`, [id]);
  if (!user) throw notFound('User not found.');
  return user;
}

const enrolInSection = (conn, studentId, sectionId) => query(
  `INSERT IGNORE INTO student_subject_enrolments (assignment_id, student_id)
   SELECT id, ? FROM faculty_subject_assignments WHERE section_id = ?`, [studentId, sectionId], conn,
);

export async function createUser(data) {
  const passwordHash = await hashPassword(data.password);
  const id = await transaction(async (conn) => {
    const { insertId } = await query(
      'INSERT INTO users (role, full_name, email, password_hash) VALUES (?, ?, ?, ?)', [data.role, data.fullName, data.email, passwordHash], conn,
    );
    if (data.role === 'student') {
      await query('INSERT INTO students (user_id, roll_number, section_id, admission_year) VALUES (?, ?, ?, ?)', [
        insertId, data.rollNumber, data.sectionId, data.admissionYear,
      ], conn);
      await enrolInSection(conn, insertId, data.sectionId);
    } else if (data.role === 'faculty') {
      await query('INSERT INTO faculty (user_id, employee_code, department, designation) VALUES (?, ?, ?, ?)', [
        insertId, data.employeeCode, data.department, data.designation,
      ], conn);
    }
    return insertId;
  });
  return getUser(id);
}

/** Moves a student. Enrolments of the same semester follow the new section;
 *  enrolments of earlier semesters stay, because they are history. */
async function moveStudent(conn, studentId, sectionId) {
  const { section_id: oldSectionId } = await queryOne('SELECT section_id FROM students WHERE user_id = ? FOR UPDATE', [studentId], conn);
  if (oldSectionId === sectionId) return;
  await query('UPDATE students SET section_id = ? WHERE user_id = ?', [sectionId, studentId], conn);
  await query(
    `DELETE e FROM student_subject_enrolments e
     JOIN faculty_subject_assignments a ON a.id = e.assignment_id AND a.section_id = ?
     JOIN sections old ON old.id = a.section_id
     JOIN sections new ON new.id = ? AND new.semester_id = old.semester_id
     WHERE e.student_id = ?`, [oldSectionId, sectionId, studentId], conn,
  );
  await enrolInSection(conn, studentId, sectionId);
}

export async function updateUser(id, data) {
  const current = await getUser(id);
  if (current.role !== data.role) throw badRequest('The role of an account cannot be changed.');
  const passwordHash = data.password ? await hashPassword(data.password) : null;
  await transaction(async (conn) => {
    await query('UPDATE users SET full_name = ?, email = ?, password_hash = COALESCE(?, password_hash) WHERE id = ?', [
      data.fullName, data.email, passwordHash, id,
    ], conn);
    if (passwordHash) await revokeSessions(id, conn);
    if (data.role === 'student') {
      await query('UPDATE students SET roll_number = ?, admission_year = ? WHERE user_id = ?', [data.rollNumber, data.admissionYear, id], conn);
      await moveStudent(conn, id, data.sectionId);
    } else if (data.role === 'faculty') {
      await query('UPDATE faculty SET employee_code = ?, department = ?, designation = ? WHERE user_id = ?', [
        data.employeeCode, data.department, data.designation, id,
      ], conn);
    }
  });
  return getUser(id);
}

export async function setUserActive(id, isActive, actorId) {
  if (id === actorId && !isActive) throw conflict('You cannot deactivate your own account.');
  await getUser(id);
  await transaction(async (conn) => {
    await query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, id], conn);
    if (!isActive) await revokeSessions(id, conn);
  });
  return getUser(id);
}
