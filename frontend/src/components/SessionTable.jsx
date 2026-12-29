import { Link } from 'react-router-dom';
import { formatDate, formatTime, sectionLabel } from '../utils/format.js';
import { StatusBadge, Turnout } from './Attendance.jsx';
import DataTable, { Pagination } from './DataTable.jsx';
import { Card } from './Layout.jsx';

/** A page of attendance sessions, used by faculty and administrators. */
export default function SessionTable({ data, basePath, onPage, showFaculty = false }) {
  const columns = [
    { label: 'Date', align: 'nowrap', render: (row) => <>{formatDate(row.sessionDate)}<small>{formatTime(row.startedAt)}</small></> },
    { label: 'Subject', render: (row) => <><strong>{row.subjectName}</strong><small>{row.subjectCode}</small></> },
    { label: 'Section', align: 'nowrap', render: (row) => sectionLabel(row) },
    { label: 'Session', render: (row) => <StatusBadge status={row.status} /> },
    { label: 'Present', align: 'nowrap', render: (row) => (row.status === 'closed' ? <Turnout {...row} /> : '–') },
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
