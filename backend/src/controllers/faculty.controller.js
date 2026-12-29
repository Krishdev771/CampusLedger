import { getFacultyToday, listFacultySchedule } from '../services/schedule.service.js';
import * as statistics from '../services/statistics.service.js';

export const classes = async (req, res) => res.json(await statistics.getFacultyClasses(req.user.id));

export async function schedule(req, res) {
  const [today, week] = await Promise.all([getFacultyToday(req.user.id), listFacultySchedule(req.user.id)]);
  res.json({ today, week });
}

export const classStatistics = async (req, res) =>
  res.json(await statistics.getClassStatistics(req.user.id, req.valid.params.assignmentId));

export const studentInClass = async (req, res) =>
  res.json(await statistics.getStudentInClass(req.user.id, req.valid.params.assignmentId, req.valid.params.studentId));
