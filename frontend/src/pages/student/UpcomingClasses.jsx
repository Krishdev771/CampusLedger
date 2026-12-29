import ClassAgenda from '../../components/ClassAgenda.jsx';
import { Empty, Loaded } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatDate, formatWeekday } from '../../utils/format.js';

export default function UpcomingClasses() {
  const upcoming = useApi(studentApi.upcoming, []);
  return (
    <>
      <PageHeader title="Upcoming classes" description="Your timetable for the next seven days." />
      <Loaded state={upcoming}>
        {(items) => {
          const dates = [...new Set(items.map((item) => item.date))];
          if (!dates.length) return <Card><Empty icon="calendar">No classes in the next seven days.</Empty></Card>;
          return (
            <div className="stack">
              {dates.map((date) => {
                const classes = items.filter((item) => item.date === date);
                return (
                  <Card key={date} title={`${formatWeekday(date)}, ${formatDate(date)}`} actions={<span className="muted">{classes.length} {classes.length === 1 ? 'class' : 'classes'}</span>} flush>
                    <ClassAgenda items={classes} detail={(item) => item.facultyName} action={(item) => <span className="room">{item.room}</span>} />
                  </Card>
                );
              })}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
