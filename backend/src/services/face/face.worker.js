// Runs the neural networks in a worker thread so a scan never blocks the API.
// Input: an image. Output: one face descriptor, or the reason there is none.
import { createRequire } from 'node:module';
import path from 'node:path';
import { parentPort } from 'node:worker_threads';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const tf = require('@tensorflow/tfjs');
const wasm = require('@tensorflow/tfjs-backend-wasm');
const packageRoot = path.dirname(require.resolve('@vladmandic/face-api/package.json'));
const faceapi = require(path.join(packageRoot, 'dist/face-api.node-wasm.js'));

const MAX_IMAGE_SIDE = 960;
const MIN_FACE_HEIGHT = 80; // pixels, after resizing
const MIN_DETECTION_SCORE = 0.75;
const BACKGROUND_FACE_RATIO = 0.6; // faces smaller than this share of the main face are ignored

async function loadModels() {
  wasm.setWasmPaths(path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm')) + path.sep);
  await tf.setBackend('wasm');
  await tf.ready();
  const models = path.join(packageRoot, 'model'); // weights ship inside the npm package
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(models);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(models);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(models);
}

async function analyse(image) {
  const { data, info } = await sharp(image)
    .rotate()
    .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: 'inside', withoutEnlargement: true })
    .flatten()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tensor = tf.tensor3d(new Uint8Array(data), [info.height, info.width, info.channels], 'int32');
  try {
    const faces = await faceapi
      .detectAllFaces(tensor, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptors();
    if (faces.length === 0) return { problem: 'no_face' };

    faces.sort((a, b) => b.detection.box.height - a.detection.box.height);
    const [main, second] = faces;
    if (second && second.detection.box.height > main.detection.box.height * BACKGROUND_FACE_RATIO) {
      return { problem: 'multiple_faces' };
    }
    if (main.detection.box.height < MIN_FACE_HEIGHT || main.detection.score < MIN_DETECTION_SCORE) {
      return { problem: 'low_quality' };
    }
    return { descriptor: Array.from(main.descriptor) };
  } finally {
    tensor.dispose();
  }
}

const ready = loadModels();
ready.then(() => parentPort.postMessage({ ready: true }), () => {});

// Requests are handled one at a time because the networks share one backend.
let queue = ready;
parentPort.on('message', ({ id, image }) => {
  queue = queue.catch(() => {}).then(async () => {
    try {
      await ready;
      parentPort.postMessage({ id, result: await analyse(Buffer.from(image)) });
    } catch (error) {
      parentPort.postMessage({ id, error: error.message });
    }
  });
});
