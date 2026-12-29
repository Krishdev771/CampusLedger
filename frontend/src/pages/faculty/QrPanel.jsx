import { useEffect, useRef, useState } from 'react';
import { ErrorNotice, Notice } from '../../components/Feedback.jsx';
import { Card } from '../../components/Layout.jsx';
import Icon from '../../components/Icon.jsx';
import QrCode from '../../components/QrCode.jsx';
import { facultyApi } from '../../services/faculty.service.js';
import { checkInLink } from '../../utils/checkInCode.js';

const RETRY_SECONDS = 3;

/** Shows the check-in code and replaces it before it runs out. */
export default function QrPanel({ session, present, total }) {
  const screen = useRef(null);
  const [code, setCode] = useState(null); // { token, renewAt, seconds }
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let stopped = false;
    let loading = false;
    let renewAt = 0;
    // Checked every second against the clock, so a sleeping tab catches up.
    const tick = async () => {
      setNow(Date.now());
      if (loading || Date.now() < renewAt) return;
      loading = true;
      try {
        const { token, refreshSeconds } = await facultyApi.qrToken(session.id);
        if (stopped) return;
        renewAt = Date.now() + refreshSeconds * 1000;
        setCode({ token, renewAt, seconds: refreshSeconds });
        setError(null);
      } catch (caught) {
        if (stopped) return;
        renewAt = Date.now() + RETRY_SECONDS * 1000;
        setCode(null); // never leave an expired code on screen
        setError(caught);
      } finally {
        loading = false;
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => { stopped = true; clearInterval(timer); };
  }, [session.id]);

  const left = code ? Math.max(0, Math.ceil((code.renewAt - now) / 1000)) : 0;
  return (
    <Card title="Student check-in" actions={<button type="button" className="button small" onClick={() => screen.current.requestFullscreen?.()}><Icon name="expand" size={16} />Full screen</button>}>
      <div className="qr-screen" ref={screen}>
        <p className="qr-title"><strong>{session.subjectCode} {session.subjectName}</strong>Open CampusLedger on your phone, choose Mark attendance and scan.</p>
        <div className="qr-holder">
          {code ? <QrCode value={checkInLink(code.token)} label="Attendance QR code" /> : <p className="muted">Preparing the code…</p>}
        </div>
        <div className="qr-timer" role="timer" aria-label={`New code in ${left} seconds`}>
          <span aria-hidden="true" style={{ width: `${code ? (left / code.seconds) * 100 : 0}%` }} />
        </div>
        <p className="qr-status"><span>New code in {left} s</span><strong>{present} of {total} present</strong></p>
      </div>
      <ErrorNotice error={error} />
      {['localhost', '127.0.0.1'].includes(window.location.hostname) && (
        <Notice>This computer is using the address “localhost”, which phones cannot open. Students need the network address of CampusLedger.</Notice>
      )}
      <p className="hint">A code can be photographed and shared, and a photo could fool the face check. Watch the room and compare the count.</p>
    </Card>
  );
}
