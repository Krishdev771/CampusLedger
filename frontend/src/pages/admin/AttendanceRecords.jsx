import { useState } from 'react';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { PageHeader } from '../../components/Layout.jsx';
import SessionTable from '../../components/SessionTable.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { sectionLabel } from '../../utils/format.js';

const loadLookups = async () => {
  const [semesters, subjects, sections, faculty] = await Promise.all([
    adminApi.list('semesters'), adminApi.list('subjects'), adminApi.list('sections'), adminApi.users({ role: 'faculty', limit: 100 }),
  ]);
  return {
    semesters: semesters.map((item) => [item.id, item.name]),
    subjects: subjects.map((item) => [item.id, `${item.code} ${item.name}`]),
    sections: sections.map((item) => [item.id, `${sectionLabel(item)}, ${item.semesterName}`]),
    faculty: faculty.items.map((item) => [item.id, item.fullName]),
  };
};

export default function AttendanceRecords() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const lookups = useApi(loadLookups, []);
  const sessions = useApi(() => adminApi.sessions({ ...filters, page }), [filters, page]);
  const select = (name, label, options = []) => ({ name, label, type: 'select', options });
  return (
    <>
      <PageHeader title="Attendance records" description="All attendance sessions on the platform." />
      <Filters values={filters} onChange={(next) => { setFilters(next); setPage(1); }}
        fields={[
          select('semesterId', 'Semester', lookups.data?.semesters), select('subjectId', 'Subject', lookups.data?.subjects),
          select('sectionId', 'Section', lookups.data?.sections), select('facultyId', 'Faculty', lookups.data?.faculty),
          { name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' },
        ]} />
      <Loaded state={sessions}>{(data) => <SessionTable data={data} basePath="/admin/attendance" onPage={setPage} showFaculty />}</Loaded>
    </>
  );
}
