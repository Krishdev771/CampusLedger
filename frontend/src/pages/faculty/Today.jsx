import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/Attendance.jsx';
import { Empty, Loaded, Notice } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import DataTable from '../../components/DataTable.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { formatDate, formatTime, sectionLabel } from '../../utils/format.js';
import StartSession from './StartSession.jsx';

function SlotAction({ slot, onStart }) {
  if (!slot.sessionId) return <button type="button" className="button primary" onClick={() => onStart(slot)}>Start attendance</button>;
  return (
    <span className="actions">
      <StatusBadge status={slot.sessionStatus} />
      <Link className="button" to={`/faculty/sessions/${slot.sessionId}`}>{slot.sessionStatus === 'active' ? 'Continue' : 'View register'}</Link>
    </span>
  );
}

export default function Today() {
  const schedule = useApi(facultyApi.schedule, []);
  const classes = useApi(facultyApi.classes, []);
  const recent = useApi(() => facultyApi.sessions({ status: 'closed', limit: 5 }), []);
  const [starting, setStarting] = useState(null); // a slot, or 'extra'
  const active = (classes.data ?? []).filter((item) => item.activeSessionId);
  return (
    <>
      <PageHeader title="Today" description="Start attendance when the class begins, and close it when everyone has been verified.">
        <button type="button" className="button" disabled={!classes.data} onClick={() => setStarting('extra')}>Start unscheduled session</button>
      </PageHeader>
      <div className="stack">
        {active.map((item) => (
          <Notice key={item.id}>Attendance is still open for {item.subjectCode}, {sectionLabel(item)}. <Link to={`/faculty/sessions/${item.activeSessionId}`}>Continue</Link></Notice>
        ))}
        <Card title="Scheduled classes" flush>
          <Loaded state={schedule}>
            {({ today }) => (today.length ? (
              <div className="agenda">
                {today.map((slot) => (
                  <div key={slot.id}>
                    <span className="time">{formatTime(slot.startTime)} to {formatTime(slot.endTime)}</span>
                    <span><strong>{slot.subjectCode}</strong> {slot.subjectName}<br /><span className="muted">{sectionLabel(slot)}, {slot.room}</span></span>
                    <SlotAction slot={slot} onStart={setStarting} />
                  </div>
                ))}
              </div>
            ) : <Empty>You have no scheduled classes today.</Empty>)}
          </Loaded>
        </Card>
        <Card title="Recently closed" actions={<Link to="/faculty/sessions">All records</Link>} flush>
          <Loaded state={recent}>
            {({ items }) => (
              <DataTable caption="Recently closed sessions" rows={items} empty="No sessions have been closed yet." columns={[
                { label: 'Date', align: 'nowrap', render: (row) => formatDate(row.sessionDate) },
                { label: 'Class', render: (row) => <><strong>{row.subjectCode}</strong> {sectionLabel(row)}</> },
                { label: 'Present', align: 'end nowrap', render: (row) => `${row.present} of ${row.total}` },
                { label: 'Register', align: 'end', render: (row) => <Link to={`/faculty/sessions/${row.id}`}>View</Link> },
              ]} />
            )}
          </Loaded>
        </Card>
      </div>
      {starting && <StartSession slot={starting === 'extra' ? null : starting} classes={classes.data} onClose={() => setStarting(null)} />}
    </>
  );
}
