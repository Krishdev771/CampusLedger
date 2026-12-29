import { useState } from 'react';
import { OUTCOME_LABELS } from '../../components/CaptureLog.jsx';
import { ErrorNotice } from '../../components/Feedback.jsx';
import { Card } from '../../components/Layout.jsx';
import { FormModal } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { facultyApi } from '../../services/faculty.service.js';
import { formatTime } from '../../utils/format.js';

/** Captures the system could not match. Faculty decide, with a reason. */
export default function PendingReviews({ captures, roster, onReviewed }) {
  const [approving, setApproving] = useState(null);
  const { run, busy, error } = useAction();
  const pending = captures.filter((item) => item.reviewStatus === 'pending');
  if (!pending.length) return null;
  const review = async (id, body) => {
    await facultyApi.review(id, body);
    await onReviewed();
  };
  return (
    <Card title={`Needs your review (${pending.length})`} flush>
      <ErrorNotice error={error} />
      {pending.map((item) => (
        <div className="capture-review" key={item.id}>
          {item.hasImage ? <img src={`/api/faculty/verifications/${item.id}/image`} alt={`Capture at ${formatTime(item.capturedAt)}`} /> : <span className="muted">Image deleted</span>}
          <div>
            <strong>{OUTCOME_LABELS[item.outcome]} at {formatTime(item.capturedAt)}</strong>
            {item.claimedStudentName && <span>{item.isSelf ? 'Self check-in from the account of' : 'Presented as'} {item.claimedStudentName}</span>}
            <span className="actions">
              <button type="button" className="button small" onClick={() => setApproving(item)}>Mark a student present</button>
              <button type="button" className="button small" disabled={busy} onClick={() => run(() => review(item.id, { action: 'dismiss' }))}>Dismiss</button>
            </span>
          </div>
        </div>
      ))}
      {approving && (
        <FormModal
          title="Approve manually" submitLabel="Mark present" onClose={() => setApproving(null)}
          initial={{ studentId: approving.claimedStudentId ?? '' }}
          fields={[
            { name: 'studentId', label: 'Student', type: 'select', options: roster.filter((row) => row.status !== 'present').map((row) => [row.studentId, `${row.rollNumber} ${row.fullName}`]) },
            { name: 'reason', label: 'How did you confirm their identity?', minLength: 3, maxLength: 255 },
          ]}
          onSubmit={(values) => review(approving.id, { action: 'approve', ...values })}
        />
      )}
    </Card>
  );
}
