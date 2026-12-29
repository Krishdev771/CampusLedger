import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { Person } from '../components/Avatar.jsx';
import { ErrorNotice, Loading } from '../components/Feedback.jsx';
import Icon from '../components/Icon.jsx';
import { useAction } from '../hooks/useAction.js';

const NAVIGATION = {
  student: [
    ['/student', 'Overview', 'home'], ['/student/check-in', 'Mark attendance', 'scan'], ['/student/attendance', 'My attendance', 'list'],
    ['/student/classmates', 'Who was present', 'users'], ['/student/schedule', 'Upcoming classes', 'calendar'], ['/student/profile', 'Profile', 'user'],
  ],
  faculty: [
    ['/faculty', 'Today', 'home'], ['/faculty/classes', 'My classes', 'book'],
    ['/faculty/sessions', 'Attendance records', 'list'], ['/faculty/timetable', 'Timetable', 'calendar'],
  ],
  admin: [
    ['/admin', 'Overview', 'chart'], ['/admin/people', 'People', 'users'], ['/admin/academics', 'Academic structure', 'layers'],
    ['/admin/classes', 'Classes and faculty', 'book'], ['/admin/timetable', 'Timetable', 'calendar'],
    ['/admin/attendance', 'Attendance records', 'list'], ['/admin/settings', 'Settings', 'settings'],
  ],
};
const ROLE_LABELS = { student: 'Student', faculty: 'Faculty', admin: 'Administrator' };

export const Brand = () => <span className="brand"><img src="/favicon.svg" alt="" width="32" height="32" />CampusLedger</span>;

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false); // the drawer on small screens
  const { run, busy, error } = useAction();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="shell">
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="topbar">
        <button type="button" className="icon-button" aria-label="Menu" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
          <Icon name={open ? 'close' : 'menu'} size={22} />
        </button>
        <Brand />
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside id="navigation" className={open ? 'sidebar is-open' : 'sidebar'}>
        <Brand />
        <nav aria-label="Main">
          {NAVIGATION[user.role].map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === `/${user.role}`}><Icon name={icon} />{label}</NavLink>
          ))}
        </nav>
        <div className="account">
          <Person name={user.fullName} detail={ROLE_LABELS[user.role]} />
          <NavLink to="/account"><Icon name="key" size={18} />Change password</NavLink>
          <button type="button" disabled={busy} onClick={() => run(logout)}><Icon name="signOut" size={18} />Sign out</button>
          <ErrorNotice error={error} />
        </div>
      </aside>
      <main id="content" tabIndex={-1}><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
    </div>
  );
}
