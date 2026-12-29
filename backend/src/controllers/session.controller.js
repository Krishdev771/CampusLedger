// Shared by faculty and administrators; the services check who may do what.
import { issueQrToken } from '../services/checkin.service.js';
import * as sessions from '../services/session.service.js';
import * as verification from '../services/verification.service.js';

async function sendSession(req, res, sessionId, status = 200) {
  const session = await sessions.getSessionFor(req.user, sessionId);
  const [roster, captures] = await Promise.all([sessions.getRoster(session), verification.listVerifications(sessionId)]);
  res.status(status).json({ session, roster, captures });
}

export async function list(req, res) {
  const filters = { ...req.valid.query };
  if (req.user.role === 'faculty') filters.facultyId = req.user.id;
  res.json(await sessions.listSessions(filters));
}

export const detail = (req, res) => sendSession(req, res, req.valid.params.sessionId);

export async function start(req, res) {
  await sendSession(req, res, await sessions.startSession(req.user, req.valid.body), 201);
}

export async function close(req, res) {
  await sessions.closeSession(req.user, req.valid.params.sessionId, req.valid.body);
  await sendSession(req, res, req.valid.params.sessionId);
}

export async function cancel(req, res) {
  await sessions.cancelSession(req.user, req.valid.params.sessionId);
  res.status(204).end();
}

export async function setRecord(req, res) {
  const { sessionId, studentId } = req.valid.params;
  await sessions.setAttendance(req.user, sessionId, studentId, req.valid.body);
  await sendSession(req, res, sessionId);
}

export async function verify(req, res) {
  res.json(await verification.verifyCapture(req.user, req.valid.params.sessionId, req.file.buffer, req.valid.body.studentId));
}

export const qrToken = async (req, res) => res.status(201).json(await issueQrToken(req.user, req.valid.params.sessionId));

export async function review(req, res) {
  await verification.reviewVerification(req.user, req.valid.params.verificationId, req.valid.body);
  res.status(204).end();
}

export async function image(req, res) {
  const jpeg = await verification.getVerificationImage(req.user, req.valid.params.verificationId);
  res.set('Cache-Control', 'no-store').type('jpeg').send(jpeg);
}
