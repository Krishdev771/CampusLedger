import { http, postImage } from './http.js';

export const facultyApi = {
  classes: () => http.get('/faculty/classes'),
  schedule: () => http.get('/faculty/schedule'),
  classStatistics: (id) => http.get(`/faculty/classes/${id}/statistics`),
  studentInClass: (id, studentId) => http.get(`/faculty/classes/${id}/students/${studentId}`),
  sessions: (params) => http.get('/faculty/sessions', { params }),
  session: (id) => http.get(`/faculty/sessions/${id}`),
  startSession: (body) => http.post('/faculty/sessions', body),
  closeSession: (id, dismissPending = false) => http.post(`/faculty/sessions/${id}/close`, { dismissPending }),
  cancelSession: (id) => http.post(`/faculty/sessions/${id}/cancel`),
  qrToken: (id) => http.post(`/faculty/sessions/${id}/qr`),
  verify: (id, blob, studentId) => postImage(`/faculty/sessions/${id}/verify`, blob, { studentId }),
  setRecord: (id, studentId, body) => http.put(`/faculty/sessions/${id}/records/${studentId}`, body),
  review: (verificationId, body) => http.post(`/faculty/verifications/${verificationId}/review`, body),
};
