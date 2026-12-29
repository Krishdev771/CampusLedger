import * as checkIn from '../services/checkin.service.js';
import * as enrolment from '../services/enrolment.service.js';
import { getStudentUpcoming } from '../services/schedule.service.js';
import * as students from '../services/student.service.js';

export async function profile(req, res) {
  const [details, face] = await Promise.all([students.getProfile(req.user.id), enrolment.getEnrolmentStatus(req.user.id)]);
  res.json({ profile: details, face });
}
export const summary = async (req, res) => res.json(await students.getSummary(req.user.id, req.valid.query.semesterId));
export const semesters = async (req, res) => res.json(await students.getSemesters(req.user.id));
export const history = async (req, res) => res.json(await students.getHistory(req.user.id, req.valid.query));
export const upcoming = async (req, res) => res.json(await getStudentUpcoming(req.user.id));
export const lectures = async (req, res) =>
  res.json(await students.getLectures(req.user.id, req.valid.params.assignmentId, req.valid.query.date));
export const classmates = async (req, res) => res.json(await students.getClassmates(req.user.id, req.valid.params.sessionId));
export const giveConsent = async (req, res) => res.json(await enrolment.giveConsent(req.user.id));
export const withdrawConsent = async (req, res) => res.json(await enrolment.withdrawConsent(req.user.id));

export const checkInState = async (req, res) => res.json(await checkIn.getCheckInState(req.user));
export const scan = async (req, res) => res.json(await checkIn.scanQrToken(req.user, req.valid.body.token));
export const verifySelf = async (req, res) => res.json(await checkIn.verifySelf(req.user, req.valid.params.sessionId, req.file.buffer));
