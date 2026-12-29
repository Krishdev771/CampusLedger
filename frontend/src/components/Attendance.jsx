import { formatPercent } from '../utils/format.js';

const STATUS = {
  present: ['Present', 'present'], absent: ['Absent', 'absent'], active: ['In progress', 'info'],
  closed: ['Closed', 'neutral'], cancelled: ['Cancelled', 'neutral'],
};

export function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] ?? ['Not marked', 'neutral'];
  return <span className={`badge badge-${tone}`}>{label}</span>;
}

/** Attendance percentage as a bar, with a tick at the required minimum. */
export function PercentBar({ value, minimum }) {
  if (value == null) return <span className="muted">{formatPercent(value)}</span>;
  const low = value < minimum;
  return (
    <span className={`percent-bar${low ? ' is-low' : ''}`}>
      <span className="track" aria-hidden="true">
        <span className="fill" style={{ width: `${value}%` }} />
        <span className="tick" style={{ left: `${minimum}%` }} />
      </span>
      <span className="value">{value}%</span>
      {low && <span className="low-label">Below {minimum}%</span>}
    </span>
  );
}
