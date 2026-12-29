import { useState } from 'react';
import { ErrorNotice, Notice } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { authApi } from '../../services/auth.service.js';

const EMPTY = { current: '', next: '', repeat: '' };

export default function Account() {
  const [values, setValues] = useState(EMPTY);
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  const set = (name) => (value) => { setSaved(false); setValues({ ...values, [name]: value }); };

  const submit = async (event) => {
    event.preventDefault();
    const ok = await run(async () => {
      if (values.next !== values.repeat) throw new Error('The new passwords do not match.');
      await authApi.changePassword(values.current, values.next);
    });
    setSaved(ok);
    if (ok) setValues(EMPTY);
  };
  return (
    <>
      <PageHeader title="Change password" description="Changing it signs you out on all other devices." />
      <Card>
        <form onSubmit={submit} style={{ maxWidth: 420 }}>
          <div className="form-grid">
            <Field label="Current password" type="password" autoComplete="current-password" value={values.current} onChange={set('current')} />
            <Field label="New password" type="password" autoComplete="new-password" minLength={8} value={values.next} onChange={set('next')}
              hint="At least 8 characters, with a letter and a number." />
            <Field label="Repeat new password" type="password" autoComplete="new-password" value={values.repeat} onChange={set('repeat')} />
          </div>
          <ErrorNotice error={error} />
          {saved && <Notice tone="success">Your password was changed.</Notice>}
          <div className="form-actions"><button className="button primary" disabled={busy}>Change password</button></div>
        </form>
      </Card>
    </>
  );
}
