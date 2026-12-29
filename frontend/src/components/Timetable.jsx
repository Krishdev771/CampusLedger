import { formatTime, sectionLabel, WEEKDAYS } from '../utils/format.js';
import { Empty } from './Feedback.jsx';

/** Weekly timetable, one column per day. `onSelect` makes slots clickable. */
export default function Timetable({ slots, onSelect, showFaculty = false }) {
  if (!slots.length) return <Empty icon="calendar">No classes are scheduled.</Empty>;
  const days = WEEKDAYS.map((name, day) => ({ name, slots: slots.filter((slot) => slot.dayOfWeek === day) }))
    .filter((day, index) => index < 5 || day.slots.length);
  return (
    <div className="timetable">
      {days.map((day) => (
        <section key={day.name}>
          <h3>{day.name}</h3>
          {!day.slots.length && <p className="muted">No classes</p>}
          {day.slots.map((slot) => {
            const content = (
              <>
                <span className="slot-time">{formatTime(slot.startTime)} to {formatTime(slot.endTime)}</span>
                <strong>{slot.subjectCode} {slot.subjectName}</strong>
                <span className="muted">{sectionLabel(slot)}, {slot.room}</span>
                {showFaculty && <span className="muted">{slot.facultyName}</span>}
              </>
            );
            return onSelect
              ? <button key={slot.id} type="button" className="slot" onClick={() => onSelect(slot)}>{content}</button>
              : <div key={slot.id} className="slot">{content}</div>;
          })}
        </section>
      ))}
    </div>
  );
}
