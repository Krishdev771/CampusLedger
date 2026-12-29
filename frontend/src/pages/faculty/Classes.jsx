import { Link } from 'react-router-dom';
import { Badge } from '../../components/Attendance.jsx';
import { Empty, Loaded } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { sectionLabel } from '../../utils/format.js';

function ClassCard({ item }) {
  return (
    <article className="link-card is-static">
      <h3><span className="code">{item.subjectCode}</span>{item.subjectName}</h3>
      <p className="muted">{sectionLabel(item)}</p>
      <div className="class-average">
        <span className="muted">Average attendance</span>
        <strong>{item.percentage == null ? '–' : `${item.percentage}%`}</strong>
      </div>
      <span className="card-foot"><span>{item.students} students</span><span>{item.sessions} sessions</span></span>
      <span className="actions">
        <Link className="button small" to={`/faculty/classes/${item.id}`}><Icon name="chart" size={16} />Statistics</Link>
        {item.activeSessionId && <Link className="button small primary" to={`/faculty/sessions/${item.activeSessionId}`}>Open session</Link>}
      </span>
    </article>
  );
}

export default function Classes() {
  const classes = useApi(facultyApi.classes, []);
  return (
    <>
      <PageHeader title="My classes" description="Subjects assigned to you, with average attendance." />
      <Loaded state={classes}>
        {(rows) => {
          if (!rows.length) return <Card><Empty icon="book">No classes are assigned to you.</Empty></Card>;
          const semesters = [...new Map(rows.map((row) => [row.semesterId, row])).values()];
          return (
            <div className="stack">
              {semesters.map(({ semesterId, semesterName, isRunning }) => (
                <section key={semesterId} className="page-section" aria-label={semesterName}>
                  <h2>{semesterName} {Boolean(isRunning) && <Badge tone="info">Running</Badge>}</h2>
                  <div className="cards">{rows.filter((row) => row.semesterId === semesterId).map((row) => <ClassCard key={row.id} item={row} />)}</div>
                </section>
              ))}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
