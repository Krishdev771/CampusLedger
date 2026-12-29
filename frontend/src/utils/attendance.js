/** Says in words what a percentage means for the student. */
export function standingText({ total, present, percentage }, minimum) {
  if (!total) return 'No classes have been recorded yet.';
  if (percentage < minimum) {
    if (minimum === 100) return 'You are below the required 100%.';
    const needed = Math.ceil((minimum * total - 100 * present) / (100 - minimum));
    return `You are below the required ${minimum}%. Attend the next ${needed} ${needed === 1 ? 'class' : 'classes'} in a row to reach it.`;
  }
  const spare = Math.floor((100 * present) / minimum - total);
  return spare > 0
    ? `You are above the required ${minimum}%. You could miss ${spare} more ${spare === 1 ? 'class' : 'classes'} and still meet it.`
    : `You meet the required ${minimum}%, with no classes to spare.`;
}

const mondayOf = (iso) => {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

/** Groups history rows (newest first) into weeks, oldest first. When older
 *  rows were cut off, the oldest week may be incomplete and is left out. */
export function byWeek({ items, total }) {
  const weeks = new Map();
  for (const { sessionDate, status } of items) {
    const date = mondayOf(sessionDate);
    const week = weeks.get(date) ?? { date, present: 0, total: 0 };
    week.total += 1;
    if (status === 'present') week.present += 1;
    weeks.set(date, week);
  }
  const complete = [...weeks.values()].reverse();
  if (items.length < total) complete.shift();
  return complete.map((week) => ({ ...week, percentage: Math.round((week.present / week.total) * 1000) / 10 }));
}
