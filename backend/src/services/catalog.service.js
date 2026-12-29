// Create, list, update and delete for the simple academic tables. Table and
// column names come only from RESOURCES below, never from a request.
import { query, queryOne, transaction } from '../config/database.js';
import { conflict, notFound } from '../utils/errors.js';

const RESOURCES = {
  courses: {
    label: 'Course',
    columns: { code: 'code', name: 'name' },
    list: 'SELECT id, code, name FROM courses ORDER BY code',
  },
  semesters: {
    label: 'Semester',
    columns: { name: 'name', startDate: 'start_date', endDate: 'end_date', isCurrent: 'is_current' },
    list: `SELECT id, name, start_date AS startDate, end_date AS endDate, is_current AS isCurrent
           FROM semesters ORDER BY start_date DESC`,
  },
  sections: {
    label: 'Section',
    columns: { courseId: 'course_id', semesterId: 'semester_id', studyYear: 'study_year', name: 'name' },
    list: `SELECT sec.id, sec.course_id AS courseId, sec.semester_id AS semesterId, sec.study_year AS studyYear, sec.name,
                  c.code AS courseCode, sem.name AS semesterName,
                  (SELECT COUNT(*) FROM students st WHERE st.section_id = sec.id) AS students
           FROM sections sec JOIN courses c ON c.id = sec.course_id JOIN semesters sem ON sem.id = sec.semester_id
           ORDER BY sem.start_date DESC, c.code, sec.study_year, sec.name`,
  },
  subjects: {
    label: 'Subject',
    columns: { courseId: 'course_id', code: 'code', name: 'name', credits: 'credits' },
    list: `SELECT sub.id, sub.course_id AS courseId, sub.code, sub.name, sub.credits, c.code AS courseCode
           FROM subjects sub JOIN courses c ON c.id = sub.course_id ORDER BY c.code, sub.code`,
  },
};

export const listResource = (resource) => query(RESOURCES[resource].list);

const toRow = (resource, data) => Object.fromEntries(
  Object.entries(RESOURCES[resource].columns).map(([field, column]) => [column, data[field]]),
);

export async function saveResource(resource, data, id = null) {
  return transaction(async (conn) => {
    const row = toRow(resource, data);
    if (id && ['sections', 'subjects'].includes(resource)) await assertCourseUnchanged(conn, resource, id, data);
    if (resource === 'semesters' && data.isCurrent) await query('UPDATE semesters SET is_current = 0', [], conn);
    if (!id) {
      const columns = Object.keys(row);
      const result = await query('INSERT INTO ?? (??) VALUES (?)', [resource, columns, Object.values(row)], conn);
      return result.insertId;
    }
    const assignments = Object.keys(row).map(() => '?? = ?').join(', ');
    const result = await query(`UPDATE ?? SET ${assignments} WHERE id = ?`, [resource, ...Object.entries(row).flat(), id], conn);
    if (!result.affectedRows) throw notFound(`${RESOURCES[resource].label} not found.`);
    return id;
  });
}

/** Moving a used section or subject would put its classes in the wrong course. */
async function assertCourseUnchanged(conn, resource, id, data) {
  const column = resource === 'sections' ? 'section_id' : 'subject_id';
  const current = await queryOne('SELECT * FROM ?? WHERE id = ? FOR UPDATE', [resource, id], conn);
  if (!current) return;
  const moved = current.course_id !== data.courseId || (resource === 'sections' && current.semester_id !== data.semesterId);
  const used = moved && await queryOne('SELECT 1 FROM faculty_subject_assignments WHERE ?? = ? LIMIT 1', [column, id], conn);
  if (used) throw conflict('The course or semester cannot change because classes already use this record.', 'IN_USE');
}

export async function deleteResource(resource, id) {
  const result = await query('DELETE FROM ?? WHERE id = ?', [resource, id]);
  if (!result.affectedRows) throw notFound(`${RESOURCES[resource].label} not found.`);
}
