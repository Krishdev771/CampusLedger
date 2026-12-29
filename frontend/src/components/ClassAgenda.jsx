import { formatTime } from '../utils/format.js';

/** Classes in time order. `action` renders the right-hand side of a row. */
export default function ClassAgenda({ items, detail, action, itemKey = (item) => item.id }) {
  return (
    <ul className="agenda">
      {items.map((item) => (
        <li key={itemKey(item)}>
          <span className="time"><strong>{formatTime(item.startTime)}</strong><small>to {formatTime(item.endTime)}</small></span>
          <span className="agenda-main"><strong>{item.subjectName}</strong><small>{item.subjectCode} · {detail(item)}</small></span>
          {action && <span className="agenda-action">{action(item)}</span>}
        </li>
      ))}
    </ul>
  );
}
