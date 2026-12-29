import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorNotice, Loading } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { Brand } from '../../layouts/AppLayout.jsx';

const FEATURES = [
  ['scan', 'Scan and verify', 'Students check in with the class code and their own face.'],
  ['users', 'See the class as it fills', 'Faculty watch the register update during the lecture.'],
  ['chart', 'Know where you stand', 'Attendance by subject, against the required minimum.'],
];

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
        <Brand />
        <div>
          <h1>Attendance that reflects who was there</h1>
          <ul>
            {FEATURES.map(([icon, title, text]) => (
              <li key={icon}><span><Icon name={icon} size={22} /></span><div><strong>{title}</strong><p>{text}</p></div></li>
            ))}
          </ul>
        </div>
      </section>
      <div className="login-form">
        <form onSubmit={(event) => { event.preventDefault(); run(() => login(email, password)); }}>
          <div>
            <h2>Sign in to your account</h2>
            <p className="muted">Use the email your administrator registered.</p>
          </div>
          <Field label="Email" type="email" name="email" autoComplete="username" value={email} onChange={setEmail} />
          <Field label="Password" type="password" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
          <ErrorNotice error={error} />
          <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="hint">Accounts are created by an administrator. Contact them if you cannot sign in.</p>
        </form>
      </div>
    </div>
  );
}
