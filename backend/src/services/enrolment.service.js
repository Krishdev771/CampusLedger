// Consent and face enrolment. Students consent for themselves; an admin then
// captures the samples in person. Students cannot enrol themselves, because
// someone could then register a friend's face under their own name.
import { query, queryOne, transaction } from '../config/database.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { AppError, conflict, notFound } from '../utils/errors.js';
import { analyseFace } from './face/faceEngine.js';
import { distanceToStudent } from './face/faceMatcher.js';
import { deleteImage } from './face/imageStore.js';
import { getSettings } from './settings.service.js';

export const REQUIRED_SAMPLES = 3;
const MAX_SAMPLES = 5;
const SAME_PERSON_DISTANCE = 0.5; // samples of one student must agree with each other

const PROBLEM_MESSAGES = {
  no_face: 'No face was found. Keep your head and shoulders in the frame and look at the camera.',
  multiple_faces: 'More than one face is in view. Only one person should be in the frame.',
  low_quality: 'The face is too small or unclear. Move closer and improve the lighting.',
};
export const problemMessage = (problem) => PROBLEM_MESSAGES[problem];

const encodeTemplate = (descriptor) => encrypt(Buffer.from(Float32Array.from(descriptor).buffer));

function decodeTemplate(stored) {
  const plain = Uint8Array.from(decrypt(stored)); // copied so the bytes are aligned
  return Array.from(new Float32Array(plain.buffer));
}

function groupTemplates(rows) {
  const byStudent = new Map();
  for (const row of rows) {
    if (!byStudent.has(row.student_id)) byStudent.set(row.student_id, []);
    byStudent.get(row.student_id).push(decodeTemplate(row.template));
  }
  return [...byStudent].map(([studentId, templates]) => ({ studentId, templates }));
}

/** Fully enrolled students of one class, ready for matching. */
export async function getClassCandidates(assignmentId) {
  const rows = await query(
    `SELECT t.student_id, t.template
     FROM face_templates t
     JOIN student_subject_enrolments e ON e.student_id = t.student_id AND e.assignment_id = ?
     JOIN users u ON u.id = t.student_id AND u.is_active = 1
     JOIN biometric_consents c ON c.student_id = t.student_id AND c.withdrawn_at IS NULL`,
    [assignmentId],
  );
  return groupTemplates(rows).filter((candidate) => candidate.templates.length >= REQUIRED_SAMPLES);
}

export async function getEnrolmentStatus(studentId) {
  const row = await queryOne(
    `SELECT s.user_id, c.granted_at, c.withdrawn_at,
            (SELECT COUNT(*) FROM face_templates t WHERE t.student_id = s.user_id) AS samples
     FROM students s LEFT JOIN biometric_consents c ON c.student_id = s.user_id
     WHERE s.user_id = ?`,
    [studentId],
  );
  if (!row) throw notFound('Student not found.');
  const consented = Boolean(row.granted_at && !row.withdrawn_at);
  return {
    consented,
    consentedAt: consented ? row.granted_at : null,
    samples: row.samples,
    requiredSamples: REQUIRED_SAMPLES,
    enrolled: row.samples >= REQUIRED_SAMPLES,
  };
}

export async function giveConsent(studentId) {
  await query(
    `INSERT INTO biometric_consents (student_id, granted_at) VALUES (?, NOW())
     ON DUPLICATE KEY UPDATE granted_at = IF(withdrawn_at IS NULL, granted_at, NOW()), withdrawn_at = NULL`,
    [studentId],
  );
  return getEnrolmentStatus(studentId);
}

/** Withdrawing deletes the templates and every stored image of the student. */
export async function withdrawConsent(studentId) {
  const files = await transaction(async (conn) => {
    await query('UPDATE biometric_consents SET withdrawn_at = NOW() WHERE student_id = ? AND withdrawn_at IS NULL', [studentId], conn);
    await query('DELETE FROM face_templates WHERE student_id = ?', [studentId], conn);
    const images = await query(
      'SELECT id, image_file FROM camera_verifications WHERE (student_id = ? OR claimed_student_id = ?) AND image_file IS NOT NULL FOR UPDATE',
      [studentId, studentId], conn,
    );
    if (images.length) {
      await query('UPDATE camera_verifications SET image_file = NULL WHERE id IN (?)', [images.map((row) => row.id)], conn);
    }
    return images.map((row) => row.image_file);
  });
  await Promise.all(files.map(deleteImage));
  return getEnrolmentStatus(studentId);
}

export async function addFaceSample(studentId, image, adminId) {
  const status = await getEnrolmentStatus(studentId);
  if (!status.consented) {
    throw conflict('This student has not given consent for face verification yet.', 'CONSENT_REQUIRED');
  }
  if (status.samples >= MAX_SAMPLES) throw conflict('This student already has the maximum number of samples.');

  const analysis = await analyseFace(image);
  if (analysis.problem) throw new AppError(422, problemMessage(analysis.problem), analysis.problem.toUpperCase());

  const { face_match_threshold: threshold } = await getSettings();
  const everyone = groupTemplates(await query('SELECT student_id, template FROM face_templates'));
  for (const { studentId: otherId, templates } of everyone) {
    const distance = distanceToStudent(analysis.descriptor, templates);
    if (otherId === studentId && distance > SAME_PERSON_DISTANCE) {
      throw conflict('This face does not match the samples already captured for this student.', 'SAMPLE_MISMATCH');
    }
    if (otherId !== studentId && distance <= threshold) {
      throw conflict('This face is already enrolled for another student.', 'FACE_ALREADY_ENROLLED');
    }
  }

  await transaction(async (conn) => {
    // The lock makes consent withdrawal and enrolment run one after the other.
    const consent = await queryOne('SELECT withdrawn_at FROM biometric_consents WHERE student_id = ? FOR UPDATE', [studentId], conn);
    if (consent.withdrawn_at) throw conflict('Consent was withdrawn.', 'CONSENT_REQUIRED');
    await query('INSERT INTO face_templates (student_id, template, enrolled_by) VALUES (?, ?, ?)', [
      studentId, encodeTemplate(analysis.descriptor), adminId,
    ], conn);
  });
  return getEnrolmentStatus(studentId);
}

export async function clearFaceSamples(studentId) {
  await query('DELETE FROM face_templates WHERE student_id = ?', [studentId]);
  return getEnrolmentStatus(studentId);
}
