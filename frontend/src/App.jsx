import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import { Loading } from './components/Feedback.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import Login from './pages/shared/Login.jsx';

// Pages load on demand, so a student never downloads the admin area.
const Account = lazy(() => import('./pages/shared/Account.jsx'));
const StudentOverview = lazy(() => import('./pages/student/StudentOverview.jsx'));
const AttendanceHistory = lazy(() => import('./pages/student/AttendanceHistory.jsx'));
const Classmates = lazy(() => import('./pages/student/Classmates.jsx'));
const UpcomingClasses = lazy(() => import('./pages/student/UpcomingClasses.jsx'));
const SelfAttendance = lazy(() => import('./pages/student/SelfAttendance.jsx'));
const Profile = lazy(() => import('./pages/student/Profile.jsx'));
const Today = lazy(() => import('./pages/faculty/Today.jsx'));
const Classes = lazy(() => import('./pages/faculty/Classes.jsx'));
const ClassDetail = lazy(() => import('./pages/faculty/ClassDetail.jsx'));
const Sessions = lazy(() => import('./pages/faculty/Sessions.jsx'));
const SessionPage = lazy(() => import('./pages/faculty/SessionPage.jsx'));
const FacultyTimetable = lazy(() => import('./pages/faculty/FacultyTimetable.jsx'));
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview.jsx'));
const People = lazy(() => import('./pages/admin/People.jsx'));
const Academics = lazy(() => import('./pages/admin/Academics.jsx'));
const TeachingClasses = lazy(() => import('./pages/admin/TeachingClasses.jsx'));
const ManageTimetable = lazy(() => import('./pages/admin/ManageTimetable.jsx'));
const AttendanceRecords = lazy(() => import('./pages/admin/AttendanceRecords.jsx'));
const SessionDetail = lazy(() => import('./pages/admin/SessionDetail.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));

function Home() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  return <Navigate to={user ? `/${user.role}` : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/account" element={<Account />} />

          <Route path="/student" element={<ProtectedRoute role="student" />}>
            <Route index element={<StudentOverview />} />
            <Route path="check-in" element={<SelfAttendance />} />
            <Route path="attendance" element={<AttendanceHistory />} />
            <Route path="classmates" element={<Classmates />} />
            <Route path="schedule" element={<UpcomingClasses />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          <Route path="/faculty" element={<ProtectedRoute role="faculty" />}>
            <Route index element={<Today />} />
            <Route path="classes" element={<Classes />} />
            <Route path="classes/:id" element={<ClassDetail />} />
            <Route path="sessions" element={<Sessions />} />
            <Route path="sessions/:id" element={<SessionPage />} />
            <Route path="timetable" element={<FacultyTimetable />} />
          </Route>

          <Route path="/admin" element={<ProtectedRoute role="admin" />}>
            <Route index element={<AdminOverview />} />
            <Route path="people" element={<People />} />
            <Route path="academics" element={<Academics />} />
            <Route path="classes" element={<TeachingClasses />} />
            <Route path="timetable" element={<ManageTimetable />} />
            <Route path="attendance" element={<AttendanceRecords />} />
            <Route path="attendance/:id" element={<SessionDetail />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
