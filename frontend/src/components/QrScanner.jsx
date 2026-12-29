import { useEffect, useRef } from 'react';
import { drawFrame, useCamera } from '../hooks/useCamera.js';
import { Notice } from './Feedback.jsx';
import Icon from './Icon.jsx';

const SCAN_INTERVAL_MS = 180;

/** Reads QR codes with the back camera and hands their text to `onScan`.
 *  Return true from `onScan` to accept the code and stop the camera. */
export default function QrScanner({ onScan, busy }) {
  const { video, status, error, start, stop } = useCamera('environment');
  const handler = useRef(onScan);
  useEffect(() => { handler.current = onScan; });

  useEffect(() => {
    if (status !== 'on') return undefined;
    let timer;
    let active = true;
    const canvas = document.createElement('canvas');
    // The decoder is loaded only when a camera is actually scanning.
    import('jsqr').then(({ default: jsQR }) => {
      const tick = () => {
        if (!active) return;
        if (video.current?.videoWidth) {
          const { width, height } = drawFrame(video.current, 800, canvas);
          const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
          const found = jsQR(data, width, height, { inversionAttempts: 'dontInvert' });
          if (found?.data && handler.current(found.data)) return stop();
        }
        timer = setTimeout(tick, SCAN_INTERVAL_MS);
      };
      tick();
    });
    return () => { active = false; clearTimeout(timer); };
  }, [status, stop, video]);

  return (
    <div className="camera">
      <div className="camera-view is-scanner">
        <video ref={video} playsInline muted aria-label="QR scanner" hidden={status !== 'on'} />
        {status === 'on' && <span className="scan-frame" aria-hidden="true" />}
        {status !== 'on' && <p><Icon name="scan" size={40} />{busy ? 'Checking the code…' : status === 'starting' ? 'Waiting for the camera…' : 'The scanner is off'}</p>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="camera-controls">
        {status === 'on'
          ? <button type="button" className="button" onClick={stop}>Stop scanning</button>
          : <button type="button" className="button primary" disabled={busy || status === 'starting'} onClick={start}><Icon name="scan" />Scan QR code</button>}
      </div>
    </div>
  );
}
