import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PercentBar } from '../../components/Attendance.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Empty, Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { Card, Figures, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatShortDate, formatTime, formatWeekday } from '../../utils/format.js';

/** Says in words what the percentage means for the student. */
function standingText({ total, present, percentage }, minimum) {
  if (!total) return 'No classes have been recorded yet.';
  if (percentage < minimum) {
    if (minimum === 100) return 'You are below the required 100%.';
    const needed = Math.ceil((minimum * total - 100 * present) / (100 - minimum));
    return `You are below the required ${minimum}%. Attend the next ${needed} ${needed === 1 ? 'class' : 'classes'} in a row to reach it.`;
  }
  const spare = Math.floor((100 * present) / minimum - total);
  return spare > 0
    ? `You are above the required ${minimum}%. You could miss ${spare} more ${spare === 1 ? 'class' : 'classes'} and still meet it.`
    : `You meet the required ${minimum}%, with no classes to spare.`;
}

const COLUMNS = (minimum) => [
  { label: 'Subject', render: (row) => <><strong>{row.subjectCode}</strong> {row.subjectName}</> },
  { label: 'Conducted', align: 'end', render: (row) => row.total },
  { label: 'Attended', align: 'end', render: (row) => row.present },
  { label: 'Missed', align: 'end', render: (row) => row.absent },
  { label: 'Attendance', render: (row) => <PercentBar value={row.percentage} minimum={minimum} /> },
  { label: 'Lectures', align: 'end nowrap', render: (row) => <Link to={`/student/classmates?class=${row.assignmentId}`}>Who was present</Link> },
];

export default function StudentOverview() {
  const semesters = useApi(studentApi.semesters, []);
  const [filters, setFilters] = useState({});
  const summary = useApi(() => studentApi.summary(filters.semesterId), [filters.semesterId]);
  const upcoming = useApi(studentApi.upcoming, []);
  return (
    <>
      <PageHeader title="Attendance overview" description="Based on lectures whose attendance has been closed by faculty.">
        <Link className="button primary" to="/student/check-in">Mark attendance</Link>
      </PageHeader>
      <Filters values={filters} onChange={setFilters}
        fields={[{ name: 'semesterId', label: 'Semester', type: 'select', options: (semesters.data ?? []).map((item) => [item.id, item.name]) }]} />
      <div className="stack">
        <Loaded state={summary}>
          {({ overall, subjects, minimumPercentage }) => (
            <div className="stack">
              <Card>
                <div className="standing">
                  <div className={`headline${overall.percentage < minimumPercentage && overall.total ? ' is-low' : ''}`}>
                    {overall.percentage == null ? '–' : `${overall.percentage}%`}
                  </div>
                  <p>{standingText(overall, minimumPercentage)}</p>
                </div>
              </Card>
              <Figures items={[['Classes conducted', overall.total], ['Classes attended', overall.present], ['Classes missed', overall.absent]]} />
              <Card title="By subject" flush>
                <DataTable caption="Attendance by subject" columns={COLUMNS(minimumPercentage)} rows={subjects} rowKey={(row) => row.assignmentId}
                  empty="You are not enrolled in any subjects yet." />
              </Card>
            </div>
          )}
        </Loaded>
        <Card title="Next classes" actions={<Link to="/student/schedule">Full week</Link>} flush>
          <Loaded state={upcoming}>
            {(items) => (items.length ? (
              <div className="agenda">
                {items.slice(0, 3).map((item) => (
                  <div key={`${item.id}-${item.date}`}>
                    <span className="time">{formatTime(item.startTime)}</span>
                    <span><strong>{item.subjectCode}</strong> {item.subjectName}, {item.room}</span>
                    <span className="muted">{formatWeekday(item.date)}, {formatShortDate(item.date)}</span>
                  </div>
                ))}
              </div>
            ) : <Empty>No classes in the next seven days.</Empty>)}
          </Loaded>
        </Card>
      </div>
    </>
  );
}
