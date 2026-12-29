// Lifecycle of an attendance session: start, record, correct, close or cancel.
import { query, queryOne, transaction } from '../config/database.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { getSettings } from './settings.service.js';

export const SESSION_SELECT = `
  SELECT ss.id, ss.assignment_id AS assignmentId, ss.session_date AS sessionDate, ss.topic, ss.status,
         ss.started_at AS startedAt, ss.ended_at AS endedAt,
         sub.code AS subjectCode, sub.name AS subjectName,
         c.code AS courseCode, sec.name AS sectionName, sec.study_year AS studyYear,
         sem.id AS semesterId, sem.name AS semesterName,
         a.faculty_id AS facultyId, fu.full_name AS facultyName, cu.full_name AS conductedByName,
         sch.start_time AS slotStart, sch.end_time AS slotEnd, sch.room
  FROM attendance_sessions ss
  JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
  JOIN subjects sub ON sub.id = a.subject_id
  JOIN sections sec ON sec.id = a.section_id
  JOIN courses c ON c.id = sec.course_id
  JOIN semesters sem ON sem.id = sec.semester_id
  JOIN users fu ON fu.id = a.faculty_id
  JOIN users cu ON cu.id = ss.conducted_by
  LEFT JOIN class_schedules sch ON sch.id = ss.schedule_id`;

/** Loads a session and checks that the actor may use it. Every session,
 *  verification and record endpoint goes through this check. */
export async function getSessionFor(actor, sessionId, conn) {
  const session = await queryOne(`${SESSION_SELECT} WHERE ss.id = ?`, [sessionId], conn);
  if (!session) throw notFound('Attendance session not found.');
  if (actor.role !== 'admin' && !(actor.role === 'faculty' && session.facultyId === actor.id)) {
    throw forbidden('This session belongs to a class that is not assigned to you.');
  }
  return session;
}

/** Locks the session row, so closing and marking cannot overlap. */
export async function lockSession(sessionId, conn) {
  return queryOne('SELECT id, status, assignment_id FROM attendance_sessions WHERE id = ? FOR UPDATE', [sessionId], conn);
}

export async function startSession(faculty, { assignmentId, scheduleId, topic }) {
  const assignment = await queryOne(
    `SELECT a.faculty_id, CURDATE() BETWEEN sem.start_date AND sem.end_date AS in_semester,
            (SELECT COUNT(*) FROM student_subject_enrolments e JOIN users u ON u.id = e.student_id
             WHERE e.assignment_id = a.id AND u.is_active = 1) AS enrolled
     FROM faculty_subject_assignments a
     JOIN sections sec ON sec.id = a.section_id
     JOIN semesters sem ON sem.id = sec.semester_id
     WHERE a.id = ?`,
    [assignmentId],
  );
  if (!assignment) throw notFound('Class not found.');
  if (assignment.faculty_id !== faculty.id) throw forbidden('This class is not assigned to you.');
  if (!assignment.in_semester) throw conflict('This class belongs to a semester that is not running today.');
  if (!assignment.enrolled) throw conflict('No students are enrolled in this class.');

  if (scheduleId) {
    const slot = await queryOne(
      'SELECT assignment_id, is_active, day_of_week = WEEKDAY(CURDATE()) AS is_today FROM class_schedules WHERE id = ?',
      [scheduleId],
    );
    if (!slot || !slot.is_active || slot.assignment_id !== assignmentId) throw badRequest('This timetable slot does not belong to the class.');
    if (!slot.is_today) throw conflict('This timetable slot is not scheduled for today.');
  }

  try {
    const result = await query(
      `INSERT INTO attendance_sessions (assignment_id, schedule_id, conducted_by, session_date, topic)
       VALUES (?, ?, ?, CURDATE(), ?)`,
      [assignmentId, scheduleId ?? null, faculty.id, topic || null],
    );
    return result.insertId;
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    throw conflict(
      error.message.includes('uq_sessions_one_active')
        ? 'This class already has an active attendance session.'
        : 'Attendance has already been taken for this timetable slot today.',
      'SESSION_EXISTS',
    );
  }
}

/** Students of a session: everyone enrolled, plus anyone already recorded. */
export async function getRoster(session) {
  const enrolledFilter = session.status === 'active' ? '' : 'AND r.id IS NOT NULL';
  return query(
    `SELECT st.user_id AS studentId, st.roll_number AS rollNumber, u.full_name AS fullName,
            r.id AS recordId, r.status, r.method, r.marked_at AS markedAt, r.verification_id AS verificationId,
            ci.scanned_at AS scannedAt, COALESCE(ci.failed_attempts, 0) AS failedAttempts,
            (SELECT COUNT(*) FROM face_templates t WHERE t.student_id = st.user_id) AS faceSamples,
            (SELECT ac.reason FROM attendance_corrections ac WHERE ac.record_id = r.id ORDER BY ac.id DESC LIMIT 1) AS lastReason
     FROM students st
     JOIN users u ON u.id = st.user_id
     LEFT JOIN attendance_records r ON r.student_id = st.user_id AND r.session_id = ?
     LEFT JOIN self_check_ins ci ON ci.student_id = st.user_id AND ci.session_id = ?
     WHERE (r.id IS NOT NULL OR (u.is_active = 1 AND EXISTS (
             SELECT 1 FROM student_subject_enrolments e WHERE e.student_id = st.user_id AND e.assignment_id = ?)))
       ${enrolledFilter}
     ORDER BY st.roll_number`,
    [session.id, session.id, session.assignmentId],
  );
}

/** Writes one manual decision together with its audit entry. */
export async function writeManualRecord(conn, { session, studentId, status, reason, actorId, verificationId = null }) {
  const existing = await queryOne(
    'SELECT id, status FROM attendance_records WHERE session_id = ? AND student_id = ? FOR UPDATE',
    [session.id, studentId], conn,
  );
  if (existing?.status === status) throw conflict(`This student is already marked ${status}.`, 'NO_CHANGE');

  let recordId = existing?.id;
  if (existing) {
    await query(
      `UPDATE attendance_records SET status = ?, method = 'manual', marked_by = ?, marked_at = NOW(),
              verification_id = COALESCE(?, verification_id) WHERE id = ?`,
      [status, actorId, verificationId, recordId], conn,
    );
  } else {
    const enrolled = await queryOne(
      'SELECT 1 FROM student_subject_enrolments WHERE assignment_id = ? AND student_id = ?',
      [session.assignment_id, studentId], conn,
    );
    if (!enrolled || session.status !== 'active') throw badRequest('This student is not on the register of this session.');
    const result = await query(
      `INSERT INTO attendance_records (session_id, student_id, status, method, verification_id, marked_by)
       VALUES (?, ?, ?, 'manual', ?, ?)`,
      [session.id, studentId, status, verificationId, actorId], conn,
    );
    recordId = result.insertId;
  }
  await query(
    'INSERT INTO attendance_corrections (record_id, old_status, new_status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
    [recordId, existing?.status ?? null, status, reason, actorId], conn,
  );
}

/** Manual entry during a session, or a correction after it has closed. */
export async function setAttendance(actor, sessionId, studentId, { status, reason }) {
  await getSessionFor(actor, sessionId);
  const { correction_window_days: windowDays } = await getSettings();
  await transaction(async (conn) => {
    const session = await lockSession(sessionId, conn);
    if (session.status === 'cancelled') throw conflict('This session was cancelled.');
    if (actor.role === 'admin' && session.status !== 'closed') {
      throw conflict('Administrators can correct attendance only after the session is closed.');
    }
    if (actor.role === 'faculty' && session.status === 'closed') {
      const { open } = await queryOne(
        'SELECT ended_at + INTERVAL ? DAY >= NOW() AS open FROM attendance_sessions WHERE id = ?', [windowDays, sessionId], conn,
      );
      if (!open) throw forbidden(`Corrections are allowed for ${windowDays} days after a session. Ask an administrator.`);
    }
    await writeManualRecord(conn, { session, studentId, status, reason, actorId: actor.id });
  });
}

/** Closing marks everyone without a record absent and publishes the session. */
export async function closeSession(actor, sessionId, { dismissPending }) {
  await getSessionFor(actor, sessionId);
  await transaction(async (conn) => {
    const session = await lockSession(sessionId, conn);
    if (session.status !== 'active') throw conflict('This session is no longer active.');
    const { pending } = await queryOne(
      "SELECT COUNT(*) AS pending FROM camera_verifications WHERE session_id = ? AND review_status = 'pending'", [sessionId], conn,
    );
    if (pending && !dismissPending) {
      throw conflict(`${pending} capture(s) still need review.`, 'PENDING_REVIEWS', { pending });
    }
    await query(
      `UPDATE camera_verifications SET review_status = 'dismissed', reviewed_by = ?, reviewed_at = NOW()
       WHERE session_id = ? AND review_status = 'pending'`,
      [actor.id, sessionId], conn,
    );
    await query(
      `INSERT INTO attendance_records (session_id, student_id, status, method, marked_by)
       SELECT ?, e.student_id, 'absent', 'system', ?
       FROM student_subject_enrolments e
       JOIN users u ON u.id = e.student_id AND u.is_active = 1
       LEFT JOIN attendance_records r ON r.session_id = ? AND r.student_id = e.student_id
       WHERE e.assignment_id = ? AND r.id IS NULL`,
      [sessionId, actor.id, sessionId, session.assignment_id], conn,
    );
    await query("UPDATE attendance_sessions SET status = 'closed', ended_at = NOW() WHERE id = ?", [sessionId], conn);
    await query('DELETE FROM session_qr_tokens WHERE session_id = ?', [sessionId], conn);
  });
}

/** Discards a session started by mistake. Cancelled sessions never count. */
export async function cancelSession(actor, sessionId) {
  await getSessionFor(actor, sessionId);
  await transaction(async (conn) => {
    const session = await lockSession(sessionId, conn);
    if (session.status !== 'active') throw conflict('Only an active session can be cancelled.');
    await query("UPDATE attendance_sessions SET status = 'cancelled', ended_at = NOW() WHERE id = ?", [sessionId], conn);
    await query('DELETE FROM session_qr_tokens WHERE session_id = ?', [sessionId], conn);
  });
}

const FILTERS = {
  facultyId: 'a.faculty_id = ?',
  assignmentId: 'ss.assignment_id = ?',
  subjectId: 'a.subject_id = ?',
  sectionId: 'a.section_id = ?',
  semesterId: 'sec.semester_id = ?',
  status: 'ss.status = ?',
  from: 'ss.session_date >= ?',
  to: 'ss.session_date <= ?',
};

export async function listSessions({ page, limit, ...filters }) {
  const active = Object.keys(FILTERS).filter((key) => filters[key] != null);
  const where = active.length ? `WHERE ${active.map((key) => FILTERS[key]).join(' AND ')}` : '';
  const values = active.map((key) => filters[key]);
  const { total } = await queryOne(
    `SELECT COUNT(*) AS total FROM attendance_sessions ss
     JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
     JOIN sections sec ON sec.id = a.section_id ${where}`, values,
  );
  const items = await query(
    `SELECT page.*,
            (SELECT COUNT(*) FROM attendance_records r WHERE r.session_id = page.id AND r.status = 'present') AS present,
            (SELECT COUNT(*) FROM attendance_records r WHERE r.session_id = page.id) AS total
     FROM (${SESSION_SELECT} ${where} ORDER BY ss.session_date DESC, ss.started_at DESC, ss.id DESC LIMIT ? OFFSET ?) AS page
     ORDER BY page.sessionDate DESC, page.startedAt DESC, page.id DESC`,
    [...values, limit, (page - 1) * limit],
  );
  return { items, total, page, limit };
}
