import { useCallback, useEffect, useRef, useState } from 'react';

const CAMERA_ERRORS = {
  NotAllowedError: 'Camera permission was refused. Allow camera access for this site in the browser settings, then try again.',
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'The camera is being used by another application.',
};

/** Opens a camera into `video`. facingMode: 'user' (front) or 'environment' (back). */
export function useCamera(facingMode) {
  const video = useRef(null);
  const stream = useRef(null);
  const wanted = useRef(false); // false once stopped, even if permission arrives later
  const [status, setStatus] = useState('off'); // off, starting, on
  const [error, setError] = useState('');

  const stop = useCallback(() => {
    wanted.current = false;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setStatus('off');
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('The camera needs a secure address. Open the site through HTTPS or localhost.');
      return;
    }
    wanted.current = true;
    setStatus('starting');
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (!wanted.current || stream.current) return media.getTracks().forEach((track) => track.stop());
      stream.current = media;
      media.getVideoTracks()[0].addEventListener('ended', () => {
        stop();
        setError('The camera was disconnected.');
      });
      video.current.srcObject = media;
      await video.current.play();
      if (wanted.current) setStatus('on');
    } catch (caught) {
      if (!wanted.current) return; // closed while starting
      stop();
      setError(CAMERA_ERRORS[caught.name] ?? 'The camera could not be started.');
    }
  }, [facingMode, stop]);

  return { video, status, error, setError, start, stop };
}

/** Draws the current video frame on a canvas, at most `maxWidth` wide. */
export function drawFrame(video, maxWidth, canvas = document.createElement('canvas')) {
  const scale = Math.min(1, maxWidth / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}
