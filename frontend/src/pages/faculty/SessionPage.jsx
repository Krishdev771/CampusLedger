import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import CaptureLog from '../../components/CaptureLog.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import { Figures, Tabs } from '../../components/Layout.jsx';
import { ConfirmModal } from '../../components/Modal.jsx';
import SessionHeader from '../../components/SessionHeader.jsx';
import SessionRegister from '../../components/SessionRegister.jsx';
import { useApi } from '../../hooks/useApi.js';
import { usePolling } from '../../hooks/usePolling.js';
import { facultyApi } from '../../services/faculty.service.js';
import PendingReviews from './PendingReviews.jsx';
import QrPanel from './QrPanel.jsx';
import VerificationPanel from './VerificationPanel.jsx';

export default function SessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useApi(() => facultyApi.session(id), [id]);
  const [dialog, setDialog] = useState(null);
  const [mode, setMode] = useState('qr');
  usePolling(state.refresh, 3000, state.data?.session.status === 'active');
  const mark = async (...args) => state.setData(await facultyApi.setRecord(...args));

  return (
    <Loaded state={state}>
      {({ session, roster, captures }) => {
        const active = session.status === 'active';
        const present = roster.filter((row) => row.status === 'present').length;
        const unmarked = roster.filter((row) => !row.status).length;
        const pending = captures.filter((item) => item.reviewStatus === 'pending').length;
        const register = <SessionRegister compact={active} session={session} roster={roster} onMark={session.status === 'cancelled' ? null : mark} />;
        return (
          <>
            <SessionHeader session={session}>
              {active && <button type="button" className="button" onClick={() => setDialog('cancel')}>Cancel session</button>}
              {active && <button type="button" className="button primary" onClick={() => setDialog('close')}>Close attendance</button>}
            </SessionHeader>
            <div className="stack">
              <Figures items={active
                ? [['Enrolled', roster.length], ['Present', present], ['Not marked yet', unmarked], ['Waiting for review', pending]]
                : [['Present', present], ['Absent', roster.length - present - unmarked], ['On the register', roster.length]]} />
              {active ? (
                <div className="columns even">
                  <div className="stack">
                    <div className="mode-tabs"><Tabs items={[['qr', 'QR check-in'], ['camera', 'Faculty camera']]} value={mode} onChange={setMode} /></div>
                    {mode === 'qr'
                      ? <QrPanel session={session} present={present} total={roster.length} />
                      : <VerificationPanel sessionId={id} roster={roster} onVerified={state.refresh} />}
                    <PendingReviews captures={captures} roster={roster} onReviewed={state.refresh} />
                  </div>
                  {register}
                </div>
              ) : register}
              <CaptureLog captures={captures} imageBase="/api/faculty/verifications" />
            </div>
            {dialog === 'close' && (
              <ConfirmModal title="Close attendance" confirmLabel="Close attendance" onClose={() => setDialog(null)}
                onConfirm={async () => state.setData(await facultyApi.closeSession(id, true))}>
                <p>{present} present. {unmarked ? `${unmarked} students without a record will be marked absent.` : 'Every student has a record.'}</p>
                {pending > 0 && <p><strong>{pending} captures still need review.</strong> Closing now dismisses them.</p>}
                <p className="muted">The register then becomes visible to the students of this class.</p>
              </ConfirmModal>
            )}
            {dialog === 'cancel' && (
              <ConfirmModal title="Cancel session" confirmLabel="Cancel session" danger onClose={() => setDialog(null)}
                onConfirm={async () => { await facultyApi.cancelSession(id); navigate('/faculty'); }}>
                <p>Use this if the session was started by mistake. It will not count towards anyone's attendance.</p>
              </ConfirmModal>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
