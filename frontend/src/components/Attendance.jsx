import { formatPercent } from '../utils/format.js';

const STATUS = {
  present: ['Present', 'present'], absent: ['Absent', 'absent'], active: ['In progress', 'live'],
  closed: ['Closed', 'neutral'], cancelled: ['Cancelled', 'neutral'],
};

export const Badge = ({ tone = 'neutral', children }) => <span className={`badge badge-${tone}`}>{children}</span>;

export function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] ?? ['Not marked', 'neutral'];
  return <Badge tone={tone}>{label}</Badge>;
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

const RADIUS = 52;
const LENGTH = 2 * Math.PI * RADIUS;

/** The headline percentage as a ring, red below the required minimum. */
export function PercentRing({ value, minimum }) {
  const low = value != null && value < minimum;
  return (
    <div className={`percent-ring${low ? ' is-low' : ''}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <g transform="rotate(-90 60 60)">
          <circle className="ring-track" cx="60" cy="60" r={RADIUS} />
          {value > 0 && <circle className="ring-fill" cx="60" cy="60" r={RADIUS} strokeDasharray={`${(value / 100) * LENGTH} ${LENGTH}`} />}
        </g>
      </svg>
      <div className="headline">{value == null ? '–' : `${value}%`}</div>
    </div>
  );
}

/** Present out of total, as a figure with a small bar. */
export function Turnout({ present, total }) {
  return (
    <span className="turnout">
      {present} of {total}
      <span aria-hidden="true"><i style={{ width: `${total ? (present / total) * 100 : 0}%` }} /></span>
    </span>
  );
}
