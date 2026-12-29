// Turns a camera frame into an attendance decision for one session.
import { query, queryOne, transaction } from '../config/database.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { getClassCandidates, problemMessage } from './enrolment.service.js';
import { analyseFace } from './face/faceEngine.js';
import { matchFace } from './face/faceMatcher.js';
import { deleteImage, readImage, saveImage } from './face/imageStore.js';
import { getSessionFor, lockSession, writeManualRecord } from './session.service.js';
import { getSettings } from './settings.service.js';

const MESSAGES = {
  matched: 'Identity verified. Marked present.',
  duplicate: 'This student is already marked present in this session.',
  no_match: 'The face could not be matched. Saved for review.',
  ambiguous: 'The face is too close to more than one student. Saved for review.',
};

/** Shared by faculty scans and student self check-in. */
export async function decide(image, assignmentId, claimedStudentId) {
  const analysis = await analyseFace(image);
  if (analysis.problem) return { outcome: analysis.problem, studentId: null, distance: null };
  const [candidates, settings] = await Promise.all([getClassCandidates(assignmentId), getSettings()]);
  return matchFace(analysis.descriptor, candidates, { threshold: settings.face_match_threshold, claimedStudentId });
}

export async function verifyCapture(faculty, sessionId, image, claimedStudentId = null) {
  const session = await getSessionFor(faculty, sessionId);
  if (session.status !== 'active') throw conflict('This session is no longer active.');
  if (claimedStudentId) {
    const enrolled = await queryOne(
      'SELECT 1 FROM student_subject_enrolments WHERE assignment_id = ? AND student_id = ?', [session.assignmentId, claimedStudentId],
    );
    if (!enrolled) throw badRequest('The selected student is not enrolled in this class.');
  }

  const decision = await decide(image, session.assignmentId, claimedStudentId);
  const needsReview = ['no_match', 'ambiguous'].includes(decision.outcome);
  // Frames without a usable face are logged, but the picture is not kept.
  const imageFile = needsReview || decision.outcome === 'matched' ? await saveImage(image) : null;

  let saved;
  try {
    saved = await transaction(async (conn) => {
      const locked = await lockSession(sessionId, conn);
      if (locked.status !== 'active') throw conflict('This session is no longer active.');

      let { outcome } = decision;
      const existing = outcome === 'matched'
        ? await queryOne('SELECT id, status FROM attendance_records WHERE session_id = ? AND student_id = ?', [sessionId, decision.studentId], conn)
        : null;
      if (existing?.status === 'present') outcome = 'duplicate';

      const { insertId } = await query(
        `INSERT INTO camera_verifications
           (session_id, claimed_student_id, student_id, outcome, distance, image_file, review_status, captured_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, claimedStudentId, decision.studentId, outcome, decision.distance,
          outcome === 'duplicate' ? null : imageFile, needsReview ? 'pending' : 'not_required', faculty.id], conn,
      );
      if (outcome === 'matched' && existing) {
        // Marked absent by hand earlier, and now verified in person.
        await query(
          `UPDATE attendance_records SET status = 'present', method = 'face', verification_id = ?, marked_by = ?, marked_at = NOW()
           WHERE id = ?`, [insertId, faculty.id, existing.id], conn,
        );
        await query(
          `INSERT INTO attendance_corrections (record_id, old_status, new_status, reason, changed_by)
           VALUES (?, 'absent', 'present', 'Verified by camera', ?)`, [existing.id, faculty.id], conn,
        );
      } else if (outcome === 'matched') {
        await query(
          `INSERT INTO attendance_records (session_id, student_id, status, method, verification_id, marked_by)
           VALUES (?, ?, 'present', 'face', ?, ?)`, [sessionId, decision.studentId, insertId, faculty.id], conn,
        );
      }
      return { id: insertId, outcome };
    });
  } catch (error) {
    if (imageFile) await deleteImage(imageFile);
    throw error;
  }
  if (saved.outcome === 'duplicate' && imageFile) await deleteImage(imageFile);

  const student = decision.studentId && await queryOne(
    `SELECT st.user_id AS studentId, st.roll_number AS rollNumber, u.full_name AS fullName
     FROM students st JOIN users u ON u.id = st.user_id WHERE st.user_id = ?`, [decision.studentId],
  );
  return {
    ...saved,
    distance: decision.distance,
    student: student || null,
    message: MESSAGES[saved.outcome] ?? problemMessage(saved.outcome),
  };
}

export const listVerifications = (sessionId) => query(
  `SELECT v.id, v.outcome, v.distance, v.review_status AS reviewStatus, v.captured_at AS capturedAt,
          v.image_file IS NOT NULL AS hasImage, v.student_id AS studentId, u.full_name AS studentName,
          v.claimed_student_id AS claimedStudentId, cu.full_name AS claimedStudentName,
          COALESCE(v.captured_by = v.claimed_student_id, 0) AS isSelf
   FROM camera_verifications v
   LEFT JOIN users u ON u.id = v.student_id
   LEFT JOIN users cu ON cu.id = v.claimed_student_id
   WHERE v.session_id = ? ORDER BY v.id DESC`,
  [sessionId],
);

async function getVerification(actor, verificationId) {
  const row = await queryOne('SELECT * FROM camera_verifications WHERE id = ?', [verificationId]);
  if (!row) throw notFound('Capture not found.');
  await getSessionFor(actor, row.session_id);
  return row;
}

export async function getVerificationImage(actor, verificationId) {
  const row = await getVerification(actor, verificationId);
  if (!row.image_file) throw notFound('This image is no longer stored.');
  return readImage(row.image_file);
}

/** Faculty decision on a failed match: approve it for a student, or dismiss it. */
export async function reviewVerification(faculty, verificationId, { action, studentId, reason }) {
  const { session_id: sessionId } = await getVerification(faculty, verificationId);
  await transaction(async (conn) => {
    const session = await lockSession(sessionId, conn);
    if (session.status !== 'active') throw conflict('This session is no longer active.');
    const row = await queryOne('SELECT review_status FROM camera_verifications WHERE id = ? FOR UPDATE', [verificationId], conn);
    if (row.review_status !== 'pending') throw conflict('This capture has already been reviewed.');
    if (action === 'approve') {
      await writeManualRecord(conn, { session, studentId, status: 'present', reason, actorId: faculty.id, verificationId });
    }
    await query(
      `UPDATE camera_verifications SET review_status = ?, student_id = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?`,
      [action === 'approve' ? 'approved' : 'dismissed', action === 'approve' ? studentId : null, faculty.id, verificationId], conn,
    );
  });
}

/** Deletes captured images older than the retention setting. */
export async function purgeExpiredImages() {
  const { image_retention_days: days } = await getSettings();
  const rows = await query(
    'SELECT id, image_file FROM camera_verifications WHERE image_file IS NOT NULL AND captured_at < NOW() - INTERVAL ? DAY', [days],
  );
  for (const row of rows) {
    await deleteImage(row.image_file);
    await query('UPDATE camera_verifications SET image_file = NULL WHERE id = ?', [row.id]);
  }
  return rows.length;
}
