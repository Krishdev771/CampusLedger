import { useState } from 'react';
import { formatDate, formatShortDate } from '../utils/format.js';
import { Empty } from './Feedback.jsx';

const TICKS = [0, 25, 50, 75, 100];

/** Attendance per day or session. points: [{ date, present, total, percentage }] */
export default function TrendChart({ points, label }) {
  const [active, setActive] = useState(null);
  if (!points.length) return <Empty>The trend appears after the first closed session.</Empty>;
  const shown = points[active];
  const labelEvery = Math.ceil(points.length / 6);
  return (
    <figure className="trend">
      <div className="trend-plot">
        {TICKS.map((tick) => <span key={tick} className="trend-grid" style={{ bottom: `${tick}%` }}><i>{tick}%</i></span>)}
        <ol onMouseLeave={() => setActive(null)}>
          {points.map((point, index) => (
            <li key={point.sessionId ?? point.date}>
              <button
                type="button"
                aria-label={`${formatDate(point.date)}: ${point.present} of ${point.total} present, ${point.percentage}%`}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              >
                <span className="bar" style={{ height: `${point.percentage}%` }} />
              </button>
              {index % labelEvery === 0 && <span className="trend-date" aria-hidden="true">{formatShortDate(point.date)}</span>}
            </li>
          ))}
        </ol>
      </div>
      <figcaption>
        {shown
          ? <><strong>{shown.percentage}%</strong> on {formatDate(shown.date)}: {shown.present} of {shown.total} present</>
          : label}
      </figcaption>
    </figure>
  );
}
