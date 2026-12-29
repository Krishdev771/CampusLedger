import { http, postImage } from './http.js';

export const adminApi = {
  overview: (semesterId) => http.get('/admin/overview', { params: { semesterId } }),

  users: (params) => http.get('/admin/users', { params }),
  saveUser: (body, id) => (id ? http.put(`/admin/users/${id}`, body) : http.post('/admin/users', body)),
  setActive: (id, isActive) => http.patch(`/admin/users/${id}/active`, { isActive }),

  faceStatus: (id) => http.get(`/admin/students/${id}/face`),
  addFaceSample: (id, blob) => postImage(`/admin/students/${id}/face`, blob),
  clearFaceSamples: (id) => http.delete(`/admin/students/${id}/face`),

  // resource: courses, semesters, sections or subjects
  list: (resource) => http.get(`/admin/${resource}`),
  save: (resource, body, id) => (id ? http.put(`/admin/${resource}/${id}`, body) : http.post(`/admin/${resource}`, body)),
  remove: (resource, id) => http.delete(`/admin/${resource}/${id}`),

  assignments: (semesterId) => http.get('/admin/assignments', { params: { semesterId } }),
  createAssignment: (body) => http.post('/admin/assignments', body),
  reassignFaculty: (id, facultyId) => http.put(`/admin/assignments/${id}/faculty`, { facultyId }),
  classStudents: (id) => http.get(`/admin/assignments/${id}/students`),
  enrolStudent: (id, rollNumber) => http.post(`/admin/assignments/${id}/students`, { rollNumber }),
  removeStudent: (id, studentId) => http.delete(`/admin/assignments/${id}/students/${studentId}`),

  schedules: (params) => http.get('/admin/schedules', { params }),
  saveSchedule: (body, id) => (id ? http.put(`/admin/schedules/${id}`, body) : http.post('/admin/schedules', body)),

  sessions: (params) => http.get('/admin/sessions', { params }),
  session: (id) => http.get(`/admin/sessions/${id}`),
  setRecord: (id, studentId, body) => http.put(`/admin/sessions/${id}/records/${studentId}`, body),

  settings: () => http.get('/admin/settings'),
  saveSettings: (body) => http.patch('/admin/settings', body),
};
