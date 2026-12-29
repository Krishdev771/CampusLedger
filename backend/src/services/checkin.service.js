// Student self-attendance. Faculty show a code that changes every 30 seconds;
// scanning it opens a short window in which the student verifies their face.
// The student is always the signed-in user, never an ID from the request.
import { query, queryOne, transaction } from '../config/database.js';
import { randomToken, sha256 } from '../utils/crypto.js';
import { AppError, conflict, forbidden } from '../utils/errors.js';
import { getEnrolmentStatus, problemMessage } from './enrolment.service.js';
import { deleteImage, saveImage } from './face/imageStore.js';
import { getSessionFor, lockSession, SESSION_SELECT } from './session.service.js';
import { decide } from './verification.service.js';

const QR_REFRESH_SECONDS = 30;
// Slightly longer than the display time, so a code scanned in its last moment still works.
const QR_LIFETIME_SECONDS = 35;
const CHECK_IN_MINUTES = 3;
export const MAX_FAILED_ATTEMPTS = 5;

const sessionEnded = () => conflict('This attendance session has ended.', 'SESSION_ENDED');
const alreadyMarked = () => conflict('Your attendance is already marked for this session.', 'ALREADY_MARKED');
const markedByFaculty = () => conflict('Your faculty member has already recorded you for this session. Please speak to them.', 'MARKED_BY_FACULTY');
const attemptsUsed = () => conflict('Your face could not be verified. Ask your faculty member to check your attendance.', 'TOO_MANY_ATTEMPTS');

function assertNotRecorded(record) {
  if (record?.status === 'present') throw alreadyMarked();
  // A faculty decision is never overruled by the student.
  if (record) throw markedByFaculty();
}
const findRecord = (sessionId, studentId, conn) => queryOne(
  'SELECT status FROM attendance_records WHERE session_id = ? AND student_id = ?', [sessionId, studentId], conn,
);

async function assertFaceEnrolled(studentId) {
  const face = await getEnrolmentStatus(studentId);
  if (!face.consented || !face.enrolled) {
    throw conflict('Your face is not enrolled yet, so you cannot check in yourself. Ask your faculty member to mark you.', 'FACE_NOT_ENROLLED');
  }
}

/** What a student may know about the session they are checking in to. */
const lectureOf = (session) => ({
  sessionId: session.id, subjectCode: session.subjectCode, subjectName: session.subjectName,
  courseCode: session.courseCode, studyYear: session.studyYear, sectionName: session.sectionName,
  sessionDate: session.sessionDate, facultyName: session.facultyName,
});

/** A new code for an active session. Earlier codes simply run out. */
export async function issueQrToken(faculty, sessionId) {
  await getSessionFor(faculty, sessionId);
  const token = randomToken();
  await transaction(async (conn) => {
    const session = await lockSession(sessionId, conn);
    if (session.status !== 'active') throw conflict('This session is no longer active.', 'SESSION_ENDED');
    // Expired codes stay a little longer, so a late scan is told "expired", not "invalid".
    await query('DELETE FROM session_qr_tokens WHERE session_id = ? AND expires_at <= NOW(3) - INTERVAL 10 MINUTE', [sessionId], conn);
    await query(
      'INSERT INTO session_qr_tokens (token_hash, session_id, expires_at) VALUES (?, ?, NOW(3) + INTERVAL ? SECOND)',
      [sha256(token), sessionId, QR_LIFETIME_SECONDS], conn,
    );
  });
  return { token, refreshSeconds: QR_REFRESH_SECONDS };
}

/** Step 1: exchanges a valid code for a check-in window of this student. */
export async function scanQrToken(student, token) {
  const code = await queryOne(
    'SELECT session_id, expires_at > NOW(3) AS is_valid FROM session_qr_tokens WHERE token_hash = ?', [sha256(token)],
  );
  if (!code) throw new AppError(400, 'This code is not valid. Scan the code shown by your faculty member.', 'QR_INVALID');
  if (!code.is_valid) throw new AppError(410, 'This code has expired. Scan the code on the screen now.', 'QR_EXPIRED');

  const session = await queryOne(`${SESSION_SELECT} WHERE ss.id = ?`, [code.session_id]);
  const enrolled = await queryOne(
    'SELECT 1 FROM student_subject_enrolments WHERE assignment_id = ? AND student_id = ?', [session.assignmentId, student.id],
  );
  if (!enrolled) throw forbidden('You are not enrolled in this class.');
  if (session.status !== 'active') throw sessionEnded();
  assertNotRecorded(await findRecord(session.id, student.id));

  await assertFaceEnrolled(student.id);
  await query(
    `INSERT INTO self_check_ins (session_id, student_id, scanned_at, expires_at)
     VALUES (?, ?, NOW(3), NOW(3) + INTERVAL ? MINUTE)
     ON DUPLICATE KEY UPDATE scanned_at = VALUES(scanned_at), expires_at = VALUES(expires_at)`,
    [session.id, student.id, CHECK_IN_MINUTES],
  );
  const { failed_attempts: failed } = await getCheckIn(session.id, student.id);
  if (failed >= MAX_FAILED_ATTEMPTS) throw attemptsUsed();
  return { lecture: lectureOf(session), secondsLeft: CHECK_IN_MINUTES * 60, attemptsLeft: MAX_FAILED_ATTEMPTS - failed };
}

const getCheckIn = (sessionId, studentId, conn) => queryOne(
  `SELECT failed_attempts, expires_at > NOW(3) AS is_open FROM self_check_ins
   WHERE session_id = ? AND student_id = ? ${conn ? 'FOR UPDATE' : ''}`, [sessionId, studentId], conn,
);

/** Step 2: the face must be the signed-in student's own. */
export async function verifySelf(student, sessionId, image) {
  const checkIn = await getCheckIn(sessionId, student.id);
  if (!checkIn) throw forbidden('Scan the code shown by your faculty member first.');
  const session = await queryOne(`${SESSION_SELECT} WHERE ss.id = ?`, [sessionId]);
  if (session.status !== 'active') throw sessionEnded();
  assertNotRecorded(await findRecord(sessionId, student.id));
  if (checkIn.failed_attempts >= MAX_FAILED_ATTEMPTS) throw attemptsUsed();
  if (!checkIn.is_open) throw new AppError(410, 'Your time to verify ran out. Scan the code again.', 'CHECK_IN_EXPIRED');

  await assertFaceEnrolled(student.id); // consent may have been withdrawn since the scan

  const decision = await decide(image, session.assignmentId, student.id);
  const failed = ['no_match', 'ambiguous'].includes(decision.outcome);
  // A picture is kept only when faculty need it to review a failed match.
  const imageFile = failed ? await saveImage(image) : null;

  let result;
  try {
    result = await transaction(async (conn) => {
      // Same lock as closing and faculty scans, so none of them can overlap.
      const locked = await lockSession(sessionId, conn);
      if (locked.status !== 'active') throw sessionEnded();
      assertNotRecorded(await findRecord(sessionId, student.id, conn));
      const { failed_attempts: attempts } = await getCheckIn(sessionId, student.id, conn);
      if (attempts >= MAX_FAILED_ATTEMPTS) throw attemptsUsed();

      const replaced = failed || decision.outcome === 'matched' ? await dismissEarlierFailures(conn, sessionId, student.id) : [];
      const { insertId } = await query(
        `INSERT INTO camera_verifications
           (session_id, claimed_student_id, student_id, outcome, distance, image_file, review_status, captured_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, student.id, decision.studentId, decision.outcome, decision.distance, imageFile, failed ? 'pending' : 'not_required', student.id], conn,
      );
      if (failed) {
        await query('UPDATE self_check_ins SET failed_attempts = failed_attempts + 1 WHERE session_id = ? AND student_id = ?', [sessionId, student.id], conn);
      } else if (decision.outcome === 'matched') {
        await query(
          `INSERT INTO attendance_records (session_id, student_id, status, method, verification_id, marked_by)
           VALUES (?, ?, 'present', 'self', ?, ?)`, [sessionId, student.id, insertId, student.id], conn,
        );
      }
      return { replaced, attemptsLeft: MAX_FAILED_ATTEMPTS - attempts - (failed ? 1 : 0) };
    });
  } catch (error) {
    if (imageFile) await deleteImage(imageFile);
    throw error;
  }
  await Promise.all(result.replaced.map(deleteImage));

  // The distance is not returned: it would help someone tune a fake.
  return { outcome: decision.outcome, message: messageFor(decision.outcome, result.attemptsLeft), attemptsLeft: result.attemptsLeft, lecture: lectureOf(session) };
}

function messageFor(outcome, attemptsLeft) {
  if (outcome === 'matched') return 'Your attendance is marked.';
  if (problemMessage(outcome)) return problemMessage(outcome);
  return attemptsLeft
    ? 'Your face did not match your enrolled samples. Face the light, remove anything covering your face and try again.'
    : 'Your face could not be verified. Your faculty member has been asked to check.';
}

/** Faculty review only the latest failure of a student. Returns files to delete. */
async function dismissEarlierFailures(conn, sessionId, studentId) {
  const rows = await query(
    `SELECT id, image_file FROM camera_verifications
     WHERE session_id = ? AND captured_by = ? AND review_status = 'pending' FOR UPDATE`, [sessionId, studentId], conn,
  );
  if (rows.length) {
    await query(
      "UPDATE camera_verifications SET review_status = 'dismissed', reviewed_at = NOW(), image_file = NULL WHERE id IN (?)",
      [rows.map((row) => row.id)], conn,
    );
  }
  return rows.map((row) => row.image_file).filter(Boolean);
}

/** Face state, and sessions where the student is marked but not yet closed. */
export async function getCheckInState(student) {
  const [face, open] = await Promise.all([
    getEnrolmentStatus(student.id),
    query(
      `SELECT ss.id AS sessionId, sub.code AS subjectCode, sub.name AS subjectName, ss.session_date AS sessionDate, r.marked_at AS markedAt
       FROM attendance_records r
       JOIN attendance_sessions ss ON ss.id = r.session_id AND ss.status = 'active'
       JOIN faculty_subject_assignments a ON a.id = ss.assignment_id
       JOIN subjects sub ON sub.id = a.subject_id
       WHERE r.student_id = ? AND r.status = 'present' ORDER BY r.marked_at DESC`, [student.id],
    ),
  ]);
  return { ready: face.consented && face.enrolled, consented: face.consented, open };
}
