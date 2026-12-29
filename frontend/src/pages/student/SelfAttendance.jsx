import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CameraCapture from '../../components/CameraCapture.jsx';
import { ErrorNotice, Loaded, Notice } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import QrScanner from '../../components/QrScanner.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { studentApi } from '../../services/student.service.js';
import { readCheckInCode } from '../../utils/checkInCode.js';
import { formatDate, formatTime, sectionLabel } from '../../utils/format.js';

// These errors mean the scan no longer helps, so the student starts again.
const RESTART_CODES = ['SESSION_ENDED', 'CHECK_IN_EXPIRED', 'ALREADY_MARKED', 'MARKED_BY_FACULTY', 'TOO_MANY_ATTEMPTS', 'FACE_NOT_ENROLLED'];

function Countdown({ until, onEnd }) {
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { if (!left) onEnd(); }, [left, onEnd]);
  return <span className="countdown"><Icon name="clock" size={16} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left</span>;
}

function Steps({ current }) {
  return (
    <ol className="steps">
      {['Scan the code', 'Verify your face', 'Done'].map((label, index) => (
        <li key={label} className={index < current ? 'is-done' : undefined} aria-current={index === current ? 'step' : undefined}>
          <span className="step-mark">{index < current ? <Icon name="check" size={16} /> : index + 1}</span>{label}
        </li>
      ))}
    </ol>
  );
}

export default function SelfAttendance() {
  const state = useApi(studentApi.checkInState, []);
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const [checkIn, setCheckIn] = useState(null); // { lecture, until }
  const [result, setResult] = useState(null); // the last answer of the face check
  const [scanError, setScanError] = useState(null);
  const { run, busy, error, clearError } = useAction();
  const marked = result?.outcome === 'matched';

  const restart = (caught) => {
    setCheckIn(null);
    setResult(null);
    clearError();
    setScanError(caught ?? null);
  };
  const submitCode = (token) => run(async () => {
    setScanError(null);
    const { secondsLeft, ...next } = await studentApi.scan(token);
    setResult(null);
    setCheckIn({ ...next, until: Date.now() + secondsLeft * 1000 });
  });
  const onScan = (text) => {
    const token = readCheckInCode(text);
    if (!token) {
      setScanError(new Error('This is not a CampusLedger attendance code.'));
      return false;
    }
    submitCode(token);
    return true;
  };
  const verify = (blob) => run(async () => {
    setResult(null);
    try {
      const answer = await studentApi.verifySelf(checkIn.lecture.sessionId, blob);
      setResult(answer);
      if (answer.outcome === 'matched') state.refresh();
    } catch (caught) {
      if (!RESTART_CODES.includes(caught.code)) throw caught;
      restart(caught);
    }
  });
  const expire = useRef(() => {});
  expire.current = () => { if (!busy) restart(new Error('Your time to verify ran out. Scan the code again.')); };
  const onExpire = useRef(() => expire.current()).current;

  // Opened from the phone's own camera app: the link already holds the code.
  const linked = useRef(null);
  useEffect(() => {
    const token = readCheckInCode(`${pathname}${hash}`);
    if (!token || linked.current === token) return;
    linked.current = token;
    navigate(pathname, { replace: true });
    submitCode(token);
  });

  const canRetry = result && !marked && result.attemptsLeft > 0;
  return (
    <>
      <PageHeader title="Mark attendance" description="Scan the code your faculty member is showing, then verify your face." />
      <Loaded state={state}>
        {({ ready, consented, open }) => (
          <div className="stack check-in">
            {!ready && (
              <Notice>
                {consented
                  ? 'Your face is not enrolled yet. Visit an administrator to have it enrolled. Until then, faculty mark your attendance.'
                  : <>To mark your own attendance, first agree to face verification on your <Link to="/student/profile">Profile</Link>, then have your face enrolled by an administrator.</>}
              </Notice>
            )}
            {ready && (
              <Card>
                <Steps current={marked ? 3 : checkIn ? 1 : 0} />
                {!checkIn && (
                  <>
                    <QrScanner onScan={onScan} busy={busy} />
                    <ErrorNotice error={error ?? scanError} />
                    <p className="hint">The code changes every 30 seconds. Scan it from the screen in your classroom.</p>
                  </>
                )}
                {checkIn && !marked && (
                  <>
                    <div className="check-in-lecture">
                      <span><strong>{checkIn.lecture.subjectCode} {checkIn.lecture.subjectName}</strong><br /><span className="muted">{sectionLabel(checkIn.lecture)}, {checkIn.lecture.facultyName}</span></span>
                      {!(result?.attemptsLeft === 0) && <Countdown until={checkIn.until} onEnd={onExpire} />}
                    </div>
                    {result && (
                      <Notice tone="error">
                        {result.message} {canRetry && result.attemptsLeft < 5 && <>{result.attemptsLeft} {result.attemptsLeft === 1 ? 'attempt' : 'attempts'} left.</>}
                      </Notice>
                    )}
                    {result?.attemptsLeft === 0
                      ? <button type="button" className="button" onClick={() => restart()}>Back to scanner</button>
                      : <CameraCapture onCapture={verify} busy={busy} captureLabel="Verify my face" autoStart />}
                    <ErrorNotice error={error} />
                  </>
                )}
                {marked && (
                  <div className="check-in-done" role="status">
                    <span className="done-mark"><Icon name="check" size={38} /></span>
                    <h2>Attendance marked</h2>
                    <p><strong>{result.lecture.subjectCode} {result.lecture.subjectName}</strong><br />{sectionLabel(result.lecture)}, {formatDate(result.lecture.sessionDate)}</p>
                    <p className="muted">Your percentage and history update when {result.lecture.facultyName} closes the session.</p>
                    <Link className="button primary" to="/student">Go to overview</Link>
                  </div>
                )}
              </Card>
            )}
            {!marked && open.map((item) => (
              <Notice key={item.sessionId} tone="success">
                <strong>{item.subjectCode} {item.subjectName}</strong>: marked present at {formatTime(item.markedAt)}. It counts once the session is closed.
              </Notice>
            ))}
          </div>
        )}
      </Loaded>
    </>
  );
}
