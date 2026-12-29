import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PercentBar, PercentRing, StatusBadge } from '../../components/Attendance.jsx';
import ClassAgenda from '../../components/ClassAgenda.jsx';
import { Empty, Loaded, Notice } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, Figures, PageHeader } from '../../components/Layout.jsx';
import TrendChart from '../../components/TrendChart.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { byWeek, standingText } from '../../utils/attendance.js';
import { formatDate, formatShortDate, formatTime, formatWeekday } from '../../utils/format.js';

function SubjectCard({ subject, minimum }) {
  return (
    <Link className="link-card" to={`/student/classmates?class=${subject.assignmentId}`} aria-label={`${subject.subjectName}: see lectures and who was present`}>
      <h3><span className="code">{subject.subjectCode}</span>{subject.subjectName}</h3>
      <PercentBar value={subject.percentage} minimum={minimum} />
      <span className="card-foot"><span>{subject.present} of {subject.total} attended</span><span>{subject.absent} missed</span></span>
    </Link>
  );
}

export default function StudentOverview() {
  const semesters = useApi(studentApi.semesters, []);
  const [filters, setFilters] = useState({});
  const summary = useApi(() => studentApi.summary(filters.semesterId), [filters.semesterId]);
  const history = useApi(() => studentApi.attendance({ semesterId: filters.semesterId, limit: 100 }), [filters.semesterId]);
  const upcoming = useApi(studentApi.upcoming, []);
  const checkIn = useApi(studentApi.checkInState, []);
  return (
    <>
      <PageHeader title="Attendance overview" description="Based on lectures whose attendance has been closed by faculty.">
        <Link className="button primary" to="/student/check-in"><Icon name="scan" />Mark attendance</Link>
      </PageHeader>
      <div className="stack">
        {checkIn.data?.open.map((item) => (
          <Notice key={item.sessionId} tone="success">{item.subjectCode} {item.subjectName}: marked present at {formatTime(item.markedAt)}. It counts once the session is closed.</Notice>
        ))}
        <Filters values={filters} onChange={setFilters}
          fields={[{ name: 'semesterId', label: 'Semester', type: 'select', options: (semesters.data ?? []).map((item) => [item.id, item.name]) }]} />
        <Loaded state={summary}>
          {({ overall, subjects, minimumPercentage }) => (
            <div className="stack">
              <div className="overview-top">
                <Card>
                  <div className="standing">
                    <PercentRing value={overall.percentage} minimum={minimumPercentage} />
                    <div><h2>Overall attendance</h2><p>{standingText(overall, minimumPercentage)}</p></div>
                  </div>
                </Card>
                <Figures items={[
                  { label: 'Classes conducted', value: overall.total, icon: 'calendar' },
                  { label: 'Classes attended', value: overall.present, icon: 'check', tone: 'present' },
                  { label: 'Classes missed', value: overall.absent, icon: 'close', tone: 'absent' },
                ]} />
              </div>
              <section className="page-section" aria-labelledby="by-subject">
                <h2 id="by-subject">By subject</h2>
                {subjects.length
                  ? <div className="cards">{subjects.map((subject) => <SubjectCard key={subject.assignmentId} subject={subject} minimum={minimumPercentage} />)}</div>
                  : <Card><Empty icon="book">You are not enrolled in any subjects yet.</Empty></Card>}
              </section>
              <Card title="Attendance by week">
                <Loaded state={history}>
                  {(data) => <TrendChart points={byWeek(data)} minimum={minimumPercentage} label="Share of classes you attended" datePrefix="week of " />}
                </Loaded>
              </Card>
            </div>
          )}
        </Loaded>
        <div className="columns even">
          <Card title="Next classes" actions={<Link to="/student/schedule">Full week</Link>} flush>
            <Loaded state={upcoming}>
              {(items) => (items.length
                ? <ClassAgenda items={items.slice(0, 4)} itemKey={(item) => `${item.id}-${item.date}`} detail={(item) => item.room}
                    action={(item) => <span className="muted">{formatWeekday(item.date).slice(0, 3)}, {formatShortDate(item.date)}</span>} />
                : <Empty icon="calendar">No classes in the next seven days.</Empty>)}
            </Loaded>
          </Card>
          <Card title="Latest records" actions={<Link to="/student/attendance">Full history</Link>} flush>
            <Loaded state={history}>
              {({ items }) => (items.length ? (
                <ul className="record-list">
                  {items.slice(0, 5).map((item) => (
                    <li key={item.id}><span><strong>{item.subjectName}</strong><small>{formatDate(item.sessionDate)}, {formatTime(item.startedAt)}</small></span><StatusBadge status={item.status} /></li>
                  ))}
                </ul>
              ) : <Empty>No classes have been recorded yet.</Empty>)}
            </Loaded>
          </Card>
        </div>
      </div>
    </>
  );
}
