// The only module that knows how descriptors are produced. To change the
// recognition technology, replace this file and keep `analyseFace`.
import { Worker } from 'node:worker_threads';
import { AppError } from '../../utils/errors.js';

let worker = null;
let nextId = 1;
const pending = new Map();

function failAll(error) {
  for (const { reject } of pending.values()) reject(error);
  pending.clear();
  worker = null; // the next request starts a new worker
}

function getWorker() {
  if (worker) return worker;
  const created = new Worker(new URL('./face.worker.js', import.meta.url));
  created.on('message', ({ id, result, error }) => {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    if (error) {
      console.error('Face analysis failed:', error);
      request.reject(new AppError(422, 'The image could not be processed. Please capture it again.', 'IMAGE_ERROR'));
    } else {
      request.resolve(result);
    }
  });
  created.on('error', (error) => {
    console.error('Face worker stopped:', error);
    failAll(new AppError(503, 'Face verification is temporarily unavailable.', 'FACE_ENGINE_ERROR'));
  });
  worker = created;
  return worker;
}

/** Starts loading the models early so the first scan is not slow. */
export const warmUpFaceEngine = () => void getWorker();

/** @returns {Promise<{descriptor: number[]} | {problem: 'no_face'|'multiple_faces'|'low_quality'}>} */
export function analyseFace(image) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, image });
  });
}

export async function stopFaceEngine() {
  await worker?.terminate();
  worker = null;
}
