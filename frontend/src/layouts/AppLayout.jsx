import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorNotice, Loading } from '../components/Feedback.jsx';
import { useAction } from '../hooks/useAction.js';

const NAVIGATION = {
  student: [['/student', 'Overview'], ['/student/check-in', 'Mark attendance'], ['/student/attendance', 'My attendance'], ['/student/classmates', 'Who was present'], ['/student/schedule', 'Upcoming classes'], ['/student/profile', 'Profile']],
  faculty: [['/faculty', 'Today'], ['/faculty/classes', 'My classes'], ['/faculty/sessions', 'Attendance records'], ['/faculty/timetable', 'Timetable']],
  admin: [['/admin', 'Overview'], ['/admin/people', 'People'], ['/admin/academics', 'Academic structure'], ['/admin/classes', 'Classes and faculty'], ['/admin/timetable', 'Timetable'], ['/admin/attendance', 'Attendance records'], ['/admin/settings', 'Settings']],
};
const ROLE_LABELS = { student: 'Student', faculty: 'Faculty', admin: 'Administrator' };

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { run, busy, error } = useAction();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip-link" href="#content">Skip to content</a>
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>CampusLedger</span>
          <button type="button" className="menu-button" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>Menu</button>
        </div>
        <div id="navigation" className={open ? 'navigation is-open' : 'navigation'}>
          <nav aria-label="Main">
            {NAVIGATION[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end={to === `/${user.role}`}>{label}</NavLink>
            ))}
          </nav>
          <div className="account">
            <strong>{user.fullName}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
            <NavLink to="/account">Change password</NavLink>
            <button type="button" disabled={busy} onClick={() => run(logout)}>Sign out</button>
            <ErrorNotice error={error} />
          </div>
        </div>
      </aside>
      <main id="content" tabIndex={-1}><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
    </div>
  );
}
