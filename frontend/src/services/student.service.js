import { http } from './http.js';

export const studentApi = {
  profile: () => http.get('/student/profile'),
  semesters: () => http.get('/student/semesters'),
  summary: (semesterId) => http.get('/student/summary', { params: { semesterId } }),
  attendance: (params) => http.get('/student/attendance', { params }),
  upcoming: () => http.get('/student/upcoming'),
  lectures: (assignmentId, date) => http.get(`/student/classes/${assignmentId}/lectures`, { params: { date } }),
  classmates: (sessionId) => http.get(`/student/lectures/${sessionId}/classmates`),
  giveConsent: () => http.post('/student/face-consent'),
  withdrawConsent: () => http.delete('/student/face-consent'),
};
