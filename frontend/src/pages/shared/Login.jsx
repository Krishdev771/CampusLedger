import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorNotice, Loading } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { Brand } from '../../layouts/AppLayout.jsx';

const FEATURES = [
  ['scan', 'Secure Attendance Check\u2011in', 'Scan the class QR code and verify your identity with facial recognition.'],
  ['users', 'Live Classroom Tracking', 'Faculty can monitor attendance in real time as students check in.'],
  ['chart', 'Smart Attendance Insights', 'Track subject-wise attendance, monitor your percentage and stay above the required minimum.'],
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
        <h1>Attendance that reflects who was there</h1>
      </section>
      <div className="login-form">
        <form onSubmit={(event) => { event.preventDefault(); run(() => login(email, password)); }}>
          <div>
            <h2>Welcome back</h2>
            <p className="muted">Sign in to access your CampusLedger account.</p>
          </div>
          <Field label="Email Address" type="email" name="email" placeholder="Enter your registered email address." autoComplete="username" value={email} onChange={setEmail} />
          <Field label="Password" type="password" name="password" placeholder="Enter your password." autoComplete="current-password" value={password} onChange={setPassword} />
          <ErrorNotice error={error} />
          <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to CampusLedger'}</button>
          <p className="hint">Don't have login credentials? Contact your administrator to get your account details or assistance with signing in.</p>
        </form>
      </div>
      <ul className="login-features" aria-label="Features">
        {FEATURES.map(([icon, title, text]) => (
          <li key={icon}><span><Icon name={icon} size={24} /></span><div><strong>{title}</strong><p>{text}</p></div></li>
        ))}
      </ul>
    </div>
  );
}
