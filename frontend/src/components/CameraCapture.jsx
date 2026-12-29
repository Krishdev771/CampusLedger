import { useEffect } from 'react';
import { drawFrame, useCamera } from '../hooks/useCamera.js';
import { Notice } from './Feedback.jsx';
import Icon from './Icon.jsx';

/** Camera preview that hands still frames to `onCapture(blob)`. It only takes
 *  pictures: every identity decision is made on the server. */
export default function CameraCapture({ onCapture, busy, captureLabel = 'Capture', disabled = false, autoStart = false }) {
  const { video, status, error, setError, start, stop } = useCamera('user');
  useEffect(() => { if (autoStart) start(); }, [autoStart, start]);

  const capture = () => drawFrame(video.current, 960).toBlob((blob) => {
    if (blob) onCapture(blob);
    else setError('The frame could not be captured. Try again.');
  }, 'image/jpeg', 0.9);

  return (
    <div className="camera">
      <div className="camera-view">
        <video ref={video} className="mirrored" playsInline muted aria-label="Camera preview" hidden={status !== 'on'} />
        {status === 'on' && <span className="face-guide" aria-hidden="true" />}
        {status !== 'on' && <p><Icon name="camera" size={40} />{status === 'starting' ? 'Waiting for the camera…' : 'The camera is off'}</p>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="camera-controls">
        {status === 'on' ? (
          <>
            <button type="button" className="button primary" disabled={busy || disabled} onClick={capture}>{busy ? 'Checking…' : captureLabel}</button>
            <button type="button" className="button" onClick={stop}>Turn off camera</button>
          </>
        ) : (
          <button type="button" className="button primary" disabled={status === 'starting'} onClick={start}><Icon name="camera" />Turn on camera</button>
        )}
      </div>
      <p className="hint">One person at a time, head and shoulders in the frame, facing the light.</p>
    </div>
  );
}
