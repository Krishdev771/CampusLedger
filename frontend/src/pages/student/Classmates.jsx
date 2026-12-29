import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StatusBadge } from '../../components/Attendance.jsx';
import { Person } from '../../components/Avatar.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Empty, Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatDate, formatTime, formatWeekday } from '../../utils/format.js';

// The selection lives in the address, so a lecture can be linked and Back works.
export default function Classmates() {
  const [params, setParams] = useSearchParams();
  const classId = params.get('class') ?? '';
  const date = params.get('date') ?? '';
  const sessionId = params.get('session') ?? '';
  const summary = useApi(() => studentApi.summary(), []);
  const lectures = useApi(classId ? () => studentApi.lectures(classId, date || undefined) : null, [classId, date]);
  const classmates = useApi(sessionId ? () => studentApi.classmates(sessionId) : null, [sessionId]);

  // A link from the attendance history carries only the lecture.
  const linkedClass = classmates.data?.lecture.assignmentId;
  useEffect(() => {
    if (!classId && linkedClass) setParams({ class: linkedClass, session: sessionId }, { replace: true });
  }, [classId, linkedClass, sessionId, setParams]);

  // When the subject and date point to a single lecture, open it directly.
  const only = date && lectures.data?.length === 1 ? lectures.data[0].id : null;
  useEffect(() => {
    if (only && !sessionId) setParams({ class: classId, date, session: only }, { replace: true });
  }, [only, sessionId, classId, date, setParams]);

  const subjects = summary.data?.subjects ?? [];
  const select = (values) => setParams(Object.fromEntries(Object.entries(values).filter(([, value]) => value)));
  return (
    <>
      <PageHeader title="Who was present" description="Choose a subject and a date to see the confirmed attendance of that lecture." />
      <Filters values={{ class: classId, date }} onChange={select}
        fields={[
          { name: 'class', label: 'Subject', type: 'select', options: subjects.map((item) => [item.assignmentId, `${item.subjectCode} ${item.subjectName}`]) },
          { name: 'date', label: 'Date', type: 'date' },
        ]} />
      {!classId && !sessionId ? <Card><Empty icon="book">Select a subject to see its lectures.</Empty></Card> : (
        <div className="columns">
          <Card title={classmates.data ? 'Students present' : 'Lecture'} flush>
            {!sessionId && <Empty>Select a lecture from the list.</Empty>}
            {sessionId && (
              <Loaded state={classmates}>
                {({ lecture, students }) => (
                  <>
                    <div className="card-body">
                      <p><strong>{lecture.subjectCode} {lecture.subjectName}</strong><br />{formatWeekday(lecture.sessionDate)} {formatDate(lecture.sessionDate)} at {formatTime(lecture.startedAt)}, {lecture.facultyName}</p>
                      <p className="lecture-count"><strong>{lecture.present}</strong> of {lecture.enrolled} students present</p>
                    </div>
                    <DataTable caption="Students present" rows={students} rowKey={(row) => row.rollNumber} empty="Nobody was marked present in this lecture."
                      columns={[
                        { label: 'Name', render: (row) => <Person name={`${row.fullName}${row.isMe ? ' (you)' : ''}`} /> },
                        { label: 'Roll number', align: 'end', render: (row) => row.rollNumber },
                      ]} />
                  </>
                )}
              </Loaded>
            )}
          </Card>
          <Card title="Lectures" flush>
            <Loaded state={lectures}>
              {(items) => (items.length ? (
                <div className="lecture-list">
                  {items.map((item) => (
                    <button key={item.id} type="button" aria-pressed={String(item.id) === sessionId} onClick={() => select({ class: classId, date, session: item.id })}>
                      <span><strong>{formatDate(item.sessionDate)}</strong>, {formatTime(item.startedAt)}</span>
                      <span className="muted">{item.present} of {item.enrolled} present</span>
                      {item.myStatus && <span><StatusBadge status={item.myStatus} /></span>}
                    </button>
                  ))}
                </div>
              ) : <Empty>{date ? 'No confirmed lecture on this date.' : 'No lectures have been confirmed yet.'}</Empty>)}
            </Loaded>
          </Card>
        </div>
      )}
    </>
  );
}
