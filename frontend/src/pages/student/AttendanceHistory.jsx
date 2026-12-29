import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/Attendance.jsx';
import DataTable, { Pagination } from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatDate, formatTime, METHOD_LABELS } from '../../utils/format.js';

const COLUMNS = [
  { label: 'Date', align: 'nowrap', render: (row) => <>{formatDate(row.sessionDate)}<small>{formatTime(row.startedAt)}</small></> },
  { label: 'Subject', render: (row) => <><strong>{row.subjectName}</strong><small>{row.subjectCode}, {row.semesterName}</small></> },
  { label: 'Faculty', render: (row) => row.facultyName },
  { label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  { label: 'Recorded', render: (row) => METHOD_LABELS[row.method] },
  { label: 'Lecture', align: 'end nowrap', render: (row) => <Link to={`/student/classmates?session=${row.sessionId}`}>Who was present</Link> },
];

export default function AttendanceHistory() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const semesters = useApi(studentApi.semesters, []);
  const summary = useApi(() => studentApi.summary(), []);
  const records = useApi(() => studentApi.attendance({ ...filters, page }), [filters, page]);
  const subjects = new Map((summary.data?.subjects ?? []).map((item) => [item.subjectId, `${item.subjectCode} ${item.subjectName}`]));
  return (
    <>
      <PageHeader title="My attendance" description="Every lecture you were registered for, newest first." />
      <Filters values={filters} onChange={(next) => { setFilters(next); setPage(1); }}
        fields={[
          { name: 'semesterId', label: 'Semester', type: 'select', options: (semesters.data ?? []).map((item) => [item.id, item.name]) },
          { name: 'subjectId', label: 'Subject', type: 'select', options: [...subjects] },
          { name: 'status', label: 'Status', type: 'select', options: [['present', 'Present'], ['absent', 'Absent']] },
          { name: 'from', label: 'From', type: 'date' },
          { name: 'to', label: 'To', type: 'date' },
        ]} />
      <Loaded state={records}>
        {(data) => (
          <Card title={`${data.present} present and ${data.total - data.present} absent`} flush>
            <DataTable caption="Attendance history" columns={COLUMNS} rows={data.items} empty="No records match these filters." />
            <Pagination {...data} onChange={setPage} />
          </Card>
        )}
      </Loaded>
    </>
  );
}
