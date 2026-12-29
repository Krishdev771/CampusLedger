import { useCallback, useEffect, useRef, useState } from 'react';
import { Notice } from './Feedback.jsx';

const CAMERA_ERRORS = {
  NotAllowedError: 'Camera permission was refused. Allow camera access for this site in the browser settings, then try again.',
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'The camera is being used by another application.',
};

/** Camera preview that hands still frames to `onCapture(blob)`. It only takes
 *  pictures: every identity decision is made on the server. */
export default function CameraCapture({ onCapture, busy, captureLabel = 'Capture', disabled = false }) {
  const video = useRef(null);
  const stream = useRef(null);
  const mounted = useRef(true);
  const [status, setStatus] = useState('off'); // off, starting, on
  const [error, setError] = useState('');

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (mounted.current) setStatus('off');
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stop(); };
  }, [stop]);

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('The camera needs a secure address. Open the site through HTTPS or localhost.');
      return;
    }
    setStatus('starting');
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (!mounted.current) return media.getTracks().forEach((track) => track.stop());
      stream.current = media;
      media.getVideoTracks()[0].addEventListener('ended', () => {
        stop();
        setError('The camera was disconnected.');
      });
      video.current.srcObject = media;
      await video.current.play();
      setStatus('on');
    } catch (caught) {
      stop();
      setError(CAMERA_ERRORS[caught.name] ?? 'The camera could not be started.');
    }
  };

  const capture = () => {
    const { videoWidth, videoHeight } = video.current;
    const scale = Math.min(1, 960 / videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(videoWidth * scale);
    canvas.height = Math.round(videoHeight * scale);
    canvas.getContext('2d').drawImage(video.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) onCapture(blob);
      else setError('The frame could not be captured. Try again.');
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="camera">
      <div className="camera-view">
        <video ref={video} playsInline muted aria-label="Camera preview" hidden={status !== 'on'} />
        {status !== 'on' && <p>{status === 'starting' ? 'Waiting for the camera…' : 'The camera is off'}</p>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="camera-controls">
        {status === 'on' ? (
          <>
            <button type="button" className="button primary" disabled={busy || disabled} onClick={capture}>{busy ? 'Checking…' : captureLabel}</button>
            <button type="button" className="button" onClick={stop}>Turn off camera</button>
          </>
        ) : (
          <button type="button" className="button primary" disabled={status === 'starting'} onClick={start}>Turn on camera</button>
        )}
      </div>
      <p className="hint">One person at a time, head and shoulders in the frame, facing the light.</p>
    </div>
  );
}
