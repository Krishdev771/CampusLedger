// Sample data for development and testing. All people are invented.
// Attendance history is stored as manual entries, because no real face was
// verified for it. No face data is created: enrolment needs a real camera.
import { pathToFileURL } from 'node:url';
import { env } from '../config/env.js';
import { pool, query, queryOne, transaction } from '../config/database.js';
import { hashPassword } from '../services/auth.service.js';

const FACULTY = [
  ['Dr. Meera Krishnan', 'meera.krishnan', 'FAC101', 'Associate Professor'],
  ['Prof. Arjun Sethi', 'arjun.sethi', 'FAC102', 'Assistant Professor'],
  ['Dr. Kavita Rao', 'kavita.rao', 'FAC103', 'Professor'],
];
const STUDENTS = {
  A: ['Krish Tanwar', 'Ananya Iyer', 'Dev Malhotra', 'Diya Nair', 'Ishaan Verma', 'Kabir Khanna', 'Meher Gill', 'Nikhil Joshi', 'Priya Menon', 'Rohan Das', 'Sana Qureshi', 'Tara Bose'],
  B: ['Aditi Kulkarni', 'Farhan Ali', 'Gauri Patil', 'Harsh Vardhan', 'Kiara Dsouza', 'Manav Chawla', 'Neha Pillai', 'Om Prakash', 'Riya Banerjee', 'Varun Reddy'],
};
const SUBJECTS = {
  previous: [['CS201', 'Data Structures', 4, 0], ['CS202', 'Digital Logic Design', 3, 2]],
  current: [['CS251', 'Database Management Systems', 4, 0], ['CS252', 'Operating Systems', 4, 1], ['CS253', 'Computer Networks', 3, 2], ['CS254', 'Software Engineering', 3, 1]],
};
// subject index -> [weekday, start, end]; section B is shifted to avoid clashes
const TIMETABLE = [
  [[0, '09:00', '10:00'], [2, '09:00', '10:00'], [4, '09:00', '10:00']],
  [[0, '10:00', '11:00'], [3, '10:00', '11:00'], [5, '10:00', '11:00']],
  [[1, '09:00', '10:00'], [3, '09:00', '10:00'], [5, '09:00', '10:00']],
  [[1, '11:00', '12:00'], [4, '11:00', '12:00']],
];
const SECTION_B_SHIFT_HOURS = 4;

// Small repeatable random generator, so every seed gives the same attendance.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const weekdayOf = (iso) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
const shiftHour = (time, hours) => `${String(Number(time.slice(0, 2)) + hours).padStart(2, '0')}${time.slice(2)}`;

export async function seed({ password = process.env.SEED_PASSWORD, log = console.log } = {}) {
  if (env.nodeEnv === 'production') throw new Error('Sample data must not be loaded in production.');
  if (!password) throw new Error('Set SEED_PASSWORD in backend/.env first.');
  if (await queryOne('SELECT 1 FROM users LIMIT 1')) {
    throw new Error('The database already has users. Run "npm run db:reset" to start again (this deletes all data).');
  }
  const passwordHash = await hashPassword(password);

  await transaction(async (conn) => {
    const insert = async (table, row) => (await query('INSERT INTO ?? SET '
      + Object.keys(row).map(() => '?? = ?').join(', '), [table, ...Object.entries(row).flat()], conn)).insertId;
    const random = createRandom(42);
    const { today } = await queryOne('SELECT CURDATE() AS today', [], conn);

    const addUser = (role, name, login) => insert('users', {
      role, full_name: name, email: `${login}@campusledger.test`, password_hash: passwordHash,
    });
    await addUser('admin', 'Platform Administrator', 'admin');
    const facultyIds = [];
    for (const [name, login, code, designation] of FACULTY) {
      const id = await addUser('faculty', name, login);
      await insert('faculty', { user_id: id, employee_code: code, department: 'Computer Science', designation });
      facultyIds.push(id);
    }

    const courseId = await insert('courses', { code: 'BTCS', name: 'B.Tech Computer Science and Engineering' });
    await insert('courses', { code: 'BTEC', name: 'B.Tech Electronics and Communication' });
    const terms = [
      { key: 'previous', studyYear: 2, historyDays: 28, start: addDays(today, -240), end: addDays(today, -90), name: 'Semester 3' },
      { key: 'current', studyYear: 2, historyDays: 35, start: addDays(today, -60), end: addDays(today, 90), name: 'Semester 4' },
    ];
    for (const term of terms) {
      term.id = await insert('semesters', { name: term.name, start_date: term.start, end_date: term.end, is_current: term.key === 'current' });
      term.sections = {};
      for (const name of Object.keys(STUDENTS)) {
        term.sections[name] = await insert('sections', { course_id: courseId, semester_id: term.id, study_year: term.studyYear, name });
      }
    }

    const studentIds = {};
    for (const [section, names] of Object.entries(STUDENTS)) {
      studentIds[section] = [];
      for (const [index, name] of names.entries()) {
        const id = await addUser('student', name, name.toLowerCase().replace(/\s+/g, '.'));
        await insert('students', {
          user_id: id, roll_number: `CS25${section}${String(index + 1).padStart(3, '0')}`, section_id: terms[1].sections[section], admission_year: 2025,
        });
        studentIds[section].push({ id, reliability: 0.68 + random() * 0.3 });
      }
    }

    for (const term of terms) {
      for (const [index, [code, name, credits, facultyIndex]] of SUBJECTS[term.key].entries()) {
        const subjectId = await insert('subjects', { course_id: courseId, code, name, credits });
        for (const [section, sectionId] of Object.entries(term.sections)) {
          const facultyId = facultyIds[facultyIndex];
          const assignmentId = await insert('faculty_subject_assignments', { faculty_id: facultyId, subject_id: subjectId, section_id: sectionId });
          await query('INSERT INTO student_subject_enrolments (assignment_id, student_id) VALUES ?', [studentIds[section].map(({ id }) => [assignmentId, id])], conn);

          const shift = section === 'B' ? SECTION_B_SHIFT_HOURS : 0;
          const slots = [];
          for (const [day, start, end] of TIMETABLE[index]) {
            const slot = { day, start: shiftHour(start, shift), end: shiftHour(end, shift) };
            slot.id = await insert('class_schedules', {
              assignment_id: assignmentId, day_of_week: day, start_time: slot.start, end_time: slot.end, room: section === 'A' ? 'Room 204' : 'Room 310',
            });
            slots.push(slot);
          }

          const lastDay = term.key === 'current' ? addDays(today, -1) : term.end;
          for (let offset = term.historyDays; offset >= 0; offset -= 1) {
            const date = addDays(lastDay, -offset);
            for (const slot of slots.filter(({ day }) => day === weekdayOf(date))) {
              const sessionId = await insert('attendance_sessions', {
                assignment_id: assignmentId, schedule_id: slot.id, conducted_by: facultyId, session_date: date, status: 'closed',
                started_at: `${date} ${slot.start}:00`, ended_at: `${date} ${slot.end}:00`,
              });
              await query('INSERT INTO attendance_records (session_id, student_id, status, method, marked_by, marked_at) VALUES ?', [
                studentIds[section].map(({ id, reliability }) => {
                  const present = random() < reliability;
                  return [sessionId, id, present ? 'present' : 'absent', present ? 'manual' : 'system', facultyId, `${date} ${slot.start}:00`];
                }),
              ], conn);
            }
          }
        }
      }
    }
  });
  log('Sample data created. Every sample account uses the SEED_PASSWORD from backend/.env:');
  log('  Admin    admin@campusledger.test');
  log('  Faculty  meera.krishnan@campusledger.test');
  log('  Student  krish.tanwar@campusledger.test');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed()
    .catch((error) => {
      console.error(`Seeding failed: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
