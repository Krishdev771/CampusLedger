import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorNotice, Loading } from '../../components/Feedback.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';

export default function Login() {
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { run, busy, error } = useAction();

  if (user === undefined) return <Loading />;
  if (user) {
    // Go back to the page that asked for sign-in, if it belongs to this role.
    const from = state?.from?.pathname;
    const target = from?.startsWith(`/${user.role}`) ? from + (state.from.search ?? '') : `/${user.role}`;
    return <Navigate to={target} replace />;
  }
  return (
    <div className="login">
      <section className="login-intro">
        <div className="brand"><img src="/favicon.svg" alt="" width="28" height="28" />CampusLedger</div>
        <div>
          <h1>Attendance that reflects who was there</h1>
          <p>Faculty verify each student by camera. Students can see their own record and who attended each lecture.</p>
        </div>
      </section>
      <form onSubmit={(event) => { event.preventDefault(); run(() => login(email, password)); }}>
        <h2>Sign in to your account</h2>
        <Field label="Email" type="email" name="email" autoComplete="username" value={email} onChange={setEmail} />
        <Field label="Password" type="password" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <ErrorNotice error={error} />
        <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="hint">Accounts are created by an administrator. Contact them if you cannot sign in.</p>
      </form>
    </div>
  );
}
