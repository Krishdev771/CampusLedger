import { Link } from 'react-router-dom';
import { formatDate, formatTime, sectionLabel } from '../utils/format.js';
import { StatusBadge } from './Attendance.jsx';
import DataTable, { Pagination } from './DataTable.jsx';
import { Card } from './Layout.jsx';

/** A page of attendance sessions, used by faculty and administrators. */
export default function SessionTable({ data, basePath, onPage, showFaculty = false }) {
  const columns = [
    { label: 'Date', align: 'nowrap', render: (row) => <>{formatDate(row.sessionDate)}, {formatTime(row.startedAt)}</> },
    { label: 'Subject', render: (row) => <><strong>{row.subjectCode}</strong> {row.subjectName}</> },
    { label: 'Section', render: (row) => sectionLabel(row) },
    { label: 'Session', render: (row) => <StatusBadge status={row.status} /> },
    { label: 'Present', align: 'end nowrap', render: (row) => (row.status === 'closed' ? `${row.present} of ${row.total}` : '–') },
    { label: 'Register', align: 'end', render: (row) => <Link to={`${basePath}/${row.id}`}>View</Link> },
  ];
  if (showFaculty) columns.splice(3, 0, { label: 'Conducted by', render: (row) => row.conductedByName });
  return (
    <Card flush>
      <DataTable caption="Attendance sessions" columns={columns} rows={data.items} empty="No sessions match these filters." />
      <Pagination {...data} onChange={onPage} />
    </Card>
  );
}
