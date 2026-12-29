import { Empty, Loaded } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatDate, formatTime, formatWeekday } from '../../utils/format.js';

export default function UpcomingClasses() {
  const upcoming = useApi(studentApi.upcoming, []);
  return (
    <>
      <PageHeader title="Upcoming classes" description="Your timetable for the next seven days." />
      <Loaded state={upcoming}>
        {(items) => {
          const dates = [...new Set(items.map((item) => item.date))];
          if (!dates.length) return <Card><Empty>No classes in the next seven days.</Empty></Card>;
          return (
            <div className="stack">
              {dates.map((date) => (
                <Card key={date} title={`${formatWeekday(date)}, ${formatDate(date)}`} flush>
                  <div className="agenda">
                    {items.filter((item) => item.date === date).map((item) => (
                      <div key={item.id}>
                        <span className="time">{formatTime(item.startTime)} to {formatTime(item.endTime)}</span>
                        <span><strong>{item.subjectCode}</strong> {item.subjectName}</span>
                        <span className="muted">{item.room}, {item.facultyName}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
