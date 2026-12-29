import { useState } from 'react';
import { ErrorNotice, Loaded, Notice } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';

const FIELDS = [
  { name: 'minimum_attendance_percent', label: 'Minimum attendance (%)', min: 1, max: 100, hint: 'Lower percentages are highlighted for students, faculty and administrators.' },
  { name: 'face_match_threshold', label: 'Face match limit', min: 0.3, max: 0.6, step: 0.01, hint: 'The greatest distance that still counts as the same person. Lower is stricter: fewer false matches, more manual reviews.' },
  { name: 'correction_window_days', label: 'Correction window (days)', min: 0, max: 180, hint: 'How long faculty can correct a closed session.' },
  { name: 'image_retention_days', label: 'Keep captured images (days)', min: 1, max: 365, hint: 'Older images are deleted automatically. Attendance records are not affected.' },
];

function SettingsForm({ initial }) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value)]));
    setSaved(await run(async () => setValues(await adminApi.saveSettings(body))));
  };
  return (
    <form onSubmit={submit} style={{ maxWidth: 520 }}>
      <div className="form-grid">
        {FIELDS.map((field) => (
          <Field key={field.name} type="number" {...field} value={values[field.name]}
            onChange={(value) => { setSaved(false); setValues({ ...values, [field.name]: value }); }} />
        ))}
      </div>
      <ErrorNotice error={error} />
      {saved && <Notice tone="success">Settings saved.</Notice>}
      <div className="form-actions"><button className="button primary" disabled={busy}>Save settings</button></div>
    </form>
  );
}

export default function Settings() {
  const settings = useApi(adminApi.settings, []);
  return (
    <>
      <PageHeader title="Settings" description="Rules that apply to the whole platform." />
      <Card><Loaded state={settings}>{(data) => <SettingsForm initial={data} />}</Loaded></Card>
    </>
  );
}
