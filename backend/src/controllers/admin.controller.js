import * as catalog from '../services/catalog.service.js';
import * as enrolment from '../services/enrolment.service.js';
import * as schedules from '../services/schedule.service.js';
import * as settings from '../services/settings.service.js';
import { getPlatformOverview } from '../services/statistics.service.js';
import * as teaching from '../services/teaching.service.js';
import * as users from '../services/user.service.js';

const noContent = (res) => res.status(204).end();

export const overview = async (req, res) => res.json(await getPlatformOverview(req.valid.query.semesterId));

// Users
export const listUsers = async (req, res) => res.json(await users.listUsers(req.valid.query));
export const createUser = async (req, res) => res.status(201).json(await users.createUser(req.valid.body));
export const updateUser = async (req, res) => res.json(await users.updateUser(req.valid.params.id, req.valid.body));
export const setUserActive = async (req, res) =>
  res.json(await users.setUserActive(req.valid.params.id, req.valid.body.isActive, req.user.id));

// Face enrolment
export const faceStatus = async (req, res) => res.json(await enrolment.getEnrolmentStatus(req.valid.params.id));
export const addFaceSample = async (req, res) =>
  res.status(201).json(await enrolment.addFaceSample(req.valid.params.id, req.file.buffer, req.user.id));
export const clearFaceSamples = async (req, res) => res.json(await enrolment.clearFaceSamples(req.valid.params.id));

// Courses, semesters, sections and subjects share one implementation
export const catalogHandlers = (resource) => ({
  list: async (req, res) => res.json(await catalog.listResource(resource)),
  create: async (req, res) => res.status(201).json({ id: await catalog.saveResource(resource, req.valid.body) }),
  update: async (req, res) => res.json({ id: await catalog.saveResource(resource, req.valid.body, req.valid.params.id) }),
  remove: async (req, res) => {
    await catalog.deleteResource(resource, req.valid.params.id);
    noContent(res);
  },
});

// Classes and enrolments
export const listAssignments = async (req, res) => res.json(await teaching.listAssignments(req.valid.query.semesterId));
export const createAssignment = async (req, res) => res.status(201).json({ id: await teaching.createAssignment(req.valid.body) });
export async function reassignFaculty(req, res) {
  await teaching.reassignFaculty(req.valid.params.id, req.valid.body.facultyId);
  noContent(res);
}
export async function deleteAssignment(req, res) {
  await teaching.deleteAssignment(req.valid.params.id);
  noContent(res);
}
export const listEnrolments = async (req, res) => res.json(await teaching.listEnrolments(req.valid.params.id));
export async function enrolStudent(req, res) {
  await teaching.enrolByRollNumber(req.valid.params.id, req.valid.body.rollNumber);
  noContent(res);
}
export async function removeEnrolment(req, res) {
  await teaching.removeEnrolment(req.valid.params.id, req.valid.params.studentId);
  noContent(res);
}

// Timetable
export const listSchedules = async (req, res) => res.json(await schedules.listSchedules(req.valid.query));
export const createSchedule = async (req, res) => res.status(201).json({ id: await schedules.createSchedule(req.valid.body) });
export async function updateSchedule(req, res) {
  await schedules.updateSchedule(req.valid.params.id, req.valid.body);
  noContent(res);
}
export async function deleteSchedule(req, res) {
  await schedules.removeSchedule(req.valid.params.id);
  noContent(res);
}

// Settings
export const getSettings = async (req, res) => res.json(await settings.getSettings());
export const updateSettings = async (req, res) => res.json(await settings.updateSettings(req.valid.body));
