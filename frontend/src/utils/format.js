// The API sends local campus dates as text, so they are never shifted here.
const toDate = (iso) => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
};
export const formatDate = (iso) => toDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatShortDate = (iso) => toDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const formatWeekday = (iso) => toDate(iso).toLocaleDateString('en-GB', { weekday: 'long' });
export const formatTime = (value) => (value.length > 10 ? value.slice(11, 16) : value.slice(0, 5));
export const formatPercent = (value) => (value == null ? 'No classes' : `${value}%`);
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const sectionLabel = (item) => `${item.courseCode} Year ${item.studyYear} ${item.sectionName ?? item.name}`;
export const METHOD_LABELS = { face: 'Face verified', self: 'Self check-in', manual: 'Faculty entry', system: 'Not recorded' };
