import { useState } from 'react';
import { Badge } from '../../components/Attendance.jsx';
import Avatar from '../../components/Avatar.jsx';
import { ErrorNotice, Loaded } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { ConfirmModal } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { formatDate } from '../../utils/format.js';

function FaceConsent({ face, onChange }) {
  const [confirming, setConfirming] = useState(false);
  const { run, busy, error } = useAction();
  return (
    <Card title="Face verification" actions={<Badge tone={face.enrolled ? 'present' : 'warning'}>{face.enrolled ? 'Enrolled' : face.consented ? 'Waiting for enrolment' : 'Not set up'}</Badge>}>
      {face.enrolled && <p>You are enrolled. You can mark your own attendance with the class code, and faculty can verify you by camera.</p>}
      {face.consented && !face.enrolled && <p>You have given consent. Visit an administrator to have your face enrolled ({face.samples} of {face.requiredSamples} samples captured).</p>}
      {!face.consented && <p>Your face is used only if you agree. Without consent, faculty mark your attendance manually.</p>}
      <p className="muted">
        During enrolment an administrator captures a few samples. They are stored as encrypted numbers, not photos.
        An image captured by faculty, or a self check-in that did not match, is kept for a limited time so faculty can review it. You can withdraw at any time.
      </p>
      <ErrorNotice error={error} />
      {face.consented ? (
        <>
          <p className="muted">Consent given on {formatDate(face.consentedAt)}.</p>
          <button type="button" className="button" onClick={() => setConfirming(true)}>Withdraw consent</button>
        </>
      ) : (
        <button type="button" className="button primary" disabled={busy} onClick={() => run(async () => onChange(await studentApi.giveConsent()))}>
          I agree to face verification
        </button>
      )}
      {confirming && (
        <ConfirmModal title="Withdraw consent" confirmLabel="Withdraw and delete" success="Consent withdrawn and face data deleted" danger onClose={() => setConfirming(false)}
          onConfirm={async () => onChange(await studentApi.withdrawConsent())}>
          <p>Your face samples and the stored images linked to you will be deleted. Your attendance records stay. To use face verification again you must be enrolled again.</p>
        </ConfirmModal>
      )}
    </Card>
  );
}

export default function Profile() {
  const state = useApi(studentApi.profile, []);
  return (
    <>
      <PageHeader title="Profile" description="Contact an administrator if any of these details are wrong." />
      <Loaded state={state}>
        {({ profile, face }) => (
          <div className="columns">
            <Card title="Academic information" flush>
              <div className="profile-head"><Avatar name={profile.fullName} /><div><h3>{profile.fullName}</h3><p className="muted">{profile.rollNumber}</p></div></div>
              <table className="details">
                <tbody>
                  {[
                    ['Email', profile.email],
                    ['Course', profile.courseName], ['Year and section', `Year ${profile.studyYear}, section ${profile.sectionName}`],
                    ['Semester', `${profile.semesterName} (${formatDate(profile.semesterStart)} to ${formatDate(profile.semesterEnd)})`],
                    ['Admission year', profile.admissionYear],
                  ].map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
                </tbody>
              </table>
            </Card>
            <FaceConsent face={face} onChange={(next) => state.setData({ profile, face: next })} />
          </div>
        )}
      </Loaded>
    </>
  );
}
