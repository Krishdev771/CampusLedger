import { useState } from 'react';
import CameraCapture from '../../components/CameraCapture.jsx';
import { ErrorNotice, Notice } from '../../components/Feedback.jsx';
import { Card } from '../../components/Layout.jsx';
import { Field } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { facultyApi } from '../../services/faculty.service.js';

const TONES = { matched: 'success', duplicate: 'info' };

/** Camera side of an active session. The server decides who is in the frame. */
export default function VerificationPanel({ sessionId, roster, onVerified }) {
  const [claimed, setClaimed] = useState('');
  const [result, setResult] = useState(null);
  const { run, busy, error } = useAction();
  const enrolled = roster.filter((row) => row.faceSamples >= 3);
  const waiting = enrolled.filter((row) => row.status !== 'present');

  const capture = (blob) => run(async () => {
    setResult(null);
    const next = await facultyApi.verify(sessionId, blob, claimed);
    setResult(next);
    if (next.outcome === 'matched') setClaimed('');
    await onVerified();
  });
  return (
    <Card title="Camera verification">
      {!enrolled.length && <Notice>No student in this class has enrolled their face yet, so the camera cannot verify anyone. Use the register to mark attendance manually.</Notice>}
      <CameraCapture onCapture={capture} busy={busy} captureLabel="Verify student" />
      <div aria-live="polite">
        {result && (
          <Notice tone={TONES[result.outcome] ?? 'error'}>
            {result.student && <><strong>{result.student.rollNumber} {result.student.fullName}</strong><br /></>}
            {result.message}
          </Notice>
        )}
      </div>
      <ErrorNotice error={error} />
      <Field label="Check a specific student (optional)" type="select" required={false} value={claimed} onChange={setClaimed}
        options={waiting.map((row) => [row.studentId, `${row.rollNumber} ${row.fullName}`])}
        hint="Leave on All to recognise anyone in the class." />
    </Card>
  );
}
