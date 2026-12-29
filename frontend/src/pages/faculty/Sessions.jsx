import { useState } from 'react';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { PageHeader } from '../../components/Layout.jsx';
import SessionTable from '../../components/SessionTable.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { sectionLabel } from '../../utils/format.js';

export default function Sessions() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const classes = useApi(facultyApi.classes, []);
  const sessions = useApi(() => facultyApi.sessions({ ...filters, page }), [filters, page]);
  const subjects = new Map((classes.data ?? []).map((item) => [item.subjectId, `${item.subjectCode} ${item.subjectName}`]));
  const available = (classes.data ?? []).filter((item) => !filters.subjectId || String(item.subjectId) === filters.subjectId);
  const change = (next) => {
    // A class of another subject would match nothing, so it is cleared.
    setFilters(next.subjectId !== filters.subjectId ? { ...next, assignmentId: '' } : next);
    setPage(1);
  };
  return (
    <>
      <PageHeader title="Attendance records" description="Sessions of the classes assigned to you." />
      <Filters values={filters} onChange={change}
        fields={[
          { name: 'subjectId', label: 'Subject', type: 'select', options: [...subjects] },
          { name: 'assignmentId', label: 'Class', type: 'select', options: available.map((item) => [item.id, `${item.subjectCode}, ${sectionLabel(item)}, ${item.semesterName}`]) },
          { name: 'status', label: 'Session', type: 'select', options: [['closed', 'Closed'], ['active', 'In progress'], ['cancelled', 'Cancelled']] },
          { name: 'from', label: 'From', type: 'date' },
          { name: 'to', label: 'To', type: 'date' },
        ]} />
      <Loaded state={sessions}>{(data) => <SessionTable data={data} basePath="/faculty/sessions" onPage={setPage} />}</Loaded>
    </>
  );
}
