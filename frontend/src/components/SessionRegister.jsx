import { useState } from 'react';
import { formatTime, METHOD_LABELS } from '../utils/format.js';
import { StatusBadge } from './Attendance.jsx';
import { Person } from './Avatar.jsx';
import DataTable from './DataTable.jsx';
import { Card, Tabs } from './Layout.jsx';
import { FormModal } from './Modal.jsx';

function recordedText(row) {
  if (row.status) return `${METHOD_LABELS[row.method]}, ${formatTime(row.markedAt)}`;
  if (row.failedAttempts) return `Self check-in failed ${row.failedAttempts}×`;
  if (row.scannedAt) return 'Scanned, verifying face';
  return row.faceSamples < 3 ? 'Face not enrolled' : '';
}

const FULL_COLUMNS = [
  { label: 'Student', render: (row) => <Person name={row.fullName} detail={row.rollNumber} /> },
  { label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  { label: 'Recorded', render: recordedText },
  { label: 'Reason', render: (row) => row.lastReason },
];
// Fits beside the camera without hiding the action button.
const COMPACT_COLUMNS = [
  { label: 'Student', render: (row) => <Person name={row.fullName} detail={row.rollNumber} /> },
  { label: 'Status', render: (row) => <><StatusBadge status={row.status} /><small>{row.lastReason ?? recordedText(row)}</small></> },
];

/** The register of one session, with manual entry when `onMark` is given. */
export default function SessionRegister({ session, roster, onMark, compact = false }) {
  const [show, setShow] = useState('all');
  const [editing, setEditing] = useState(null);
  const count = (status) => roster.filter((row) => row.status === status).length;
  const unmarked = roster.filter((row) => !row.status).length;
  const tabs = [['all', `All (${roster.length})`], ['present', `Present (${count('present')})`], ['absent', `Absent (${count('absent')})`]];
  if (unmarked) tabs.push(['unmarked', `Not marked (${unmarked})`]);
  const rows = roster.filter((row) => show === 'all' || (row.status ?? 'unmarked') === show);

  const columns = [...(compact ? COMPACT_COLUMNS : FULL_COLUMNS)];
  if (onMark) {
    columns.push({
      label: 'Action', align: 'end',
      render: (row) => (
        <button type="button" className="button small" onClick={() => setEditing(row)} aria-label={`Edit attendance of ${row.fullName}`}>
          {row.status ? 'Correct' : 'Mark'}
        </button>
      ),
    });
  }
  return (
    <Card title="Register" flush>
      <Tabs items={tabs} value={show} onChange={setShow} />
      <DataTable caption="Register" columns={columns} rows={rows} rowKey={(row) => row.studentId} empty="No students in this group." />
      {editing && (
        <FormModal
          title={`${editing.rollNumber} ${editing.fullName}`}
          fields={[
            { name: 'status', label: 'Attendance', type: 'select', options: [['present', 'Present'], ['absent', 'Absent']].filter(([key]) => key !== editing.status) },
            { name: 'reason', label: 'Reason', minLength: 3, maxLength: 255, hint: 'Kept in the audit history with your name.' },
          ]}
          initial={{ status: editing.status === 'present' ? 'absent' : 'present' }}
          success="Attendance saved"
          onSubmit={(values) => onMark(session.id, editing.studentId, values)}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  );
}
