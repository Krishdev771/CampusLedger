import { formatDate, formatTime, sectionLabel } from '../utils/format.js';
import { StatusBadge } from './Attendance.jsx';
import { PageHeader } from './Layout.jsx';

export default function SessionHeader({ session, children }) {
  const details = [sectionLabel(session), `${formatDate(session.sessionDate)} at ${formatTime(session.startedAt)}`, session.conductedByName, session.room, session.topic];
  return (
    <PageHeader title={`${session.subjectCode} ${session.subjectName}`} description={<><StatusBadge status={session.status} /> {details.filter(Boolean).join(' · ')}</>}>
      {children}
    </PageHeader>
  );
}
