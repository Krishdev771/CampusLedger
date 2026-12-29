import { http, postImage } from './http.js';

export const studentApi = {
  profile: () => http.get('/student/profile'),
  semesters: () => http.get('/student/semesters'),
  summary: (semesterId) => http.get('/student/summary', { params: { semesterId } }),
  attendance: (params) => http.get('/student/attendance', { params }),
  upcoming: () => http.get('/student/upcoming'),
  lectures: (assignmentId, date) => http.get(`/student/classes/${assignmentId}/lectures`, { params: { date } }),
  classmates: (sessionId) => http.get(`/student/lectures/${sessionId}/classmates`),
  checkInState: () => http.get('/student/check-in'),
  scan: (token) => http.post('/student/check-in/scan', { token }),
  verifySelf: (sessionId, blob) => postImage(`/student/check-in/${sessionId}/verify`, blob),
  giveConsent: () => http.post('/student/face-consent'),
  withdrawConsent: () => http.delete('/student/face-consent'),
};
