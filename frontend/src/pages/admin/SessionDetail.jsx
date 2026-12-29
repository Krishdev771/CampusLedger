import { Link, useParams } from 'react-router-dom';
import CaptureLog from '../../components/CaptureLog.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import SessionHeader from '../../components/SessionHeader.jsx';
import SessionRegister from '../../components/SessionRegister.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';

export default function SessionDetail() {
  const { id } = useParams();
  const state = useApi(() => adminApi.session(id), [id]);
  const mark = async (...args) => state.setData(await adminApi.setRecord(...args));
  return (
    <Loaded state={state}>
      {({ session, roster, captures }) => (
        <>
          <SessionHeader session={session}><Link className="button" to="/admin/attendance">All records</Link></SessionHeader>
          <div className="stack">
            <SessionRegister session={session} roster={roster} onMark={session.status === 'closed' ? mark : null} />
            <CaptureLog captures={captures} imageBase="/api/admin/verifications" />
          </div>
        </>
      )}
    </Loaded>
  );
}
