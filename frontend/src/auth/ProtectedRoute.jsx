import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '../components/Feedback.jsx';
import { useAuth } from './AuthContext.jsx';

/** Hides pages from other roles. The API enforces the same rules itself. */
export default function ProtectedRoute({ role }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  return <Outlet />;
}
