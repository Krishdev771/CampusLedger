import { z } from 'zod';

const id = z.coerce.number().int().positive();
const text = (max) => z.string().trim().min(1, 'This field is required').max(max);
const date = z.iso.date('Use the format YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use the format HH:MM').transform((v) => v.slice(0, 5));
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(190));
// bcrypt ignores everything after 72 bytes, so longer passwords are refused.
const password = z.string().min(8, 'Use at least 8 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Include at least one letter and one number');
const reason = z.string().trim().min(3, 'Give a short reason').max(255);

// Empty query values ("?subjectId=") mean "no filter".
const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());
const paging = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
};

export const params = (...names) => ({ params: z.object(Object.fromEntries(names.map((name) => [name, id]))) });

export const loginBody = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });
export const passwordBody = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });

export const semesterQuery = z.object({ semesterId: optional(id) });
export const historyQuery = z.object({
  subjectId: optional(id), semesterId: optional(id), status: optional(z.enum(['present', 'absent'])),
  from: optional(date), to: optional(date), ...paging,
});
export const lecturesQuery = z.object({ date: optional(date) });

export const startSessionBody = z.object({
  assignmentId: id, scheduleId: id.nullish(), topic: z.string().trim().max(200).optional(),
});
export const sessionsQuery = z.object({
  assignmentId: optional(id), subjectId: optional(id), sectionId: optional(id), semesterId: optional(id), facultyId: optional(id),
  status: optional(z.enum(['active', 'closed', 'cancelled'])), from: optional(date), to: optional(date), ...paging,
});
export const verifyBody = z.object({ studentId: optional(id) });
export const scanBody = z.object({ token: z.string().trim().min(1, 'Scan a code').max(200) });
export const recordBody = z.object({ status: z.enum(['present', 'absent']), reason });
export const closeBody = z.object({ dismissPending: z.boolean().default(false) });
export const reviewBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve'), studentId: id, reason }),
  z.object({ action: z.literal('dismiss') }),
]);

const userSchema = (passwordRule) => {
  const base = { fullName: text(120), email, password: passwordRule };
  return z.discriminatedUnion('role', [
    z.object({
      role: z.literal('student'), ...base, rollNumber: text(30), sectionId: id,
      admissionYear: z.coerce.number().int().min(2000).max(2100),
    }),
    z.object({ role: z.literal('faculty'), ...base, employeeCode: text(30), department: text(120), designation: text(80) }),
    z.object({ role: z.literal('admin'), ...base }),
  ]);
};
export const createUserBody = userSchema(password);
export const updateUserBody = userSchema(optional(password));
export const usersQuery = z.object({
  role: z.enum(['student', 'faculty', 'admin']), search: optional(z.string().trim().max(100)), sectionId: optional(id),
  isActive: optional(z.enum(['true', 'false']).transform((v) => v === 'true')), ...paging,
});
export const activeBody = z.object({ isActive: z.boolean() });

export const catalogBodies = {
  courses: z.object({ code: text(20), name: text(150) }),
  semesters: z.object({ name: text(60), startDate: date, endDate: date, isCurrent: z.boolean().default(false) })
    .refine((v) => v.endDate > v.startDate, { path: ['endDate'], message: 'Must be after the start date' }),
  sections: z.object({ courseId: id, semesterId: id, studyYear: z.coerce.number().int().min(1).max(6), name: text(20) }),
  subjects: z.object({ courseId: id, code: text(20), name: text(150), credits: z.coerce.number().int().min(0).max(30) }),
};

export const assignmentBody = z.object({ facultyId: id, subjectId: id, sectionId: id });
export const reassignBody = z.object({ facultyId: id });
export const enrolBody = z.object({ rollNumber: text(30) });
export const schedulesQuery = z.object({ semesterId: optional(id), assignmentId: optional(id) });
export const scheduleBody = z.object({
  assignmentId: id, dayOfWeek: z.coerce.number().int().min(0).max(6), startTime: time, endTime: time, room: text(40),
}).refine((v) => v.endTime > v.startTime, { path: ['endTime'], message: 'Must be after the start time' });

export const settingsBody = z.object({
  minimum_attendance_percent: z.number().int().min(1).max(100),
  face_match_threshold: z.number().min(0.3).max(0.6),
  correction_window_days: z.number().int().min(0).max(180),
  image_retention_days: z.number().int().min(1).max(365),
}).partial();
