import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { StatusBadge, Turnout } from '../../components/Attendance.jsx';
import ClassAgenda from '../../components/ClassAgenda.jsx';
import { Empty, Loaded } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, Figures, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { formatDate, formatPercent, sectionLabel } from '../../utils/format.js';
import StartSession from './StartSession.jsx';

function SlotAction({ slot, onStart }) {
  if (!slot.sessionId) return <button type="button" className="button primary" onClick={() => onStart(slot)}><Icon name="play" size={16} />Start attendance</button>;
  return (
    <span className="actions">
      <StatusBadge status={slot.sessionStatus} />
      <Link className="button" to={`/faculty/sessions/${slot.sessionId}`}>{slot.sessionStatus === 'active' ? 'Continue' : 'View register'}</Link>
    </span>
  );
}

function summarise(classes, today) {
  const running = classes.filter((item) => item.isRunning);
  const total = running.reduce((sum, item) => sum + item.total, 0);
  const present = running.reduce((sum, item) => sum + item.present, 0);
  return [
    { label: 'Classes today', value: today.length, note: `${today.filter((slot) => !slot.sessionId).length} without attendance yet`, icon: 'calendar' },
    { label: 'Assigned classes', value: running.length, note: 'this semester', icon: 'book' },
    { label: 'Average attendance', value: formatPercent(total ? Math.round((present / total) * 1000) / 10 : null), note: 'this semester', icon: 'chart', tone: 'present' },
    { label: 'Open sessions', value: classes.filter((item) => item.activeSessionId).length, note: 'right now', icon: 'clock', tone: 'warning' },
  ];
}

export default function Today() {
  const { user } = useAuth();
  const schedule = useApi(facultyApi.schedule, []);
  const classes = useApi(facultyApi.classes, []);
  const recent = useApi(() => facultyApi.sessions({ status: 'closed', limit: 5 }), []);
  const [starting, setStarting] = useState(null); // a slot, or 'extra'
  const active = (classes.data ?? []).filter((item) => item.activeSessionId);
  return (
    <>
      <PageHeader title="Today" description={`Welcome, ${user.fullName}. Start attendance when the class begins, and close it when everyone has been verified.`}>
        <button type="button" className="button" disabled={!classes.data} onClick={() => setStarting('extra')}><Icon name="plus" size={18} />Start unscheduled session</button>
      </PageHeader>
      <div className="stack">
        {active.map((item) => (
          <div key={item.id} className="live-banner">
            <span><StatusBadge status="active" /> Attendance is still open for <strong>{item.subjectCode} {item.subjectName}</strong>, {sectionLabel(item)}</span>
            <Link className="button" to={`/faculty/sessions/${item.activeSessionId}`}>Open session<Icon name="arrow" size={16} /></Link>
          </div>
        ))}
        {classes.data && schedule.data && <Figures items={summarise(classes.data, schedule.data.today)} />}
        <div className="columns">
          <Card title="Scheduled classes" flush>
            <Loaded state={schedule}>
              {({ today }) => (today.length
                ? <ClassAgenda items={today} detail={(slot) => `${sectionLabel(slot)}, ${slot.room}`} action={(slot) => <SlotAction slot={slot} onStart={setStarting} />} />
                : <Empty icon="calendar">You have no scheduled classes today.</Empty>)}
            </Loaded>
          </Card>
          <Card title="Recently closed" actions={<Link to="/faculty/sessions">All records</Link>} flush>
            <Loaded state={recent}>
              {({ items }) => (items.length ? (
                <ul className="record-list">
                  {items.map((row) => (
                    <li key={row.id}>
                      <span><Link to={`/faculty/sessions/${row.id}`}>{row.subjectCode}, {sectionLabel(row)}</Link><small>{formatDate(row.sessionDate)}</small></span>
                      <Turnout {...row} />
                    </li>
                  ))}
                </ul>
              ) : <Empty>No sessions have been closed yet.</Empty>)}
            </Loaded>
          </Card>
        </div>
      </div>
      {starting && <StartSession slot={starting === 'extra' ? null : starting} classes={classes.data} onClose={() => setStarting(null)} />}
    </>
  );
}
