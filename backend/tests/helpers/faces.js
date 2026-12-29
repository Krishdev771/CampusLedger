// Cuts single faces out of the sample photos that ship with the face library.
// Variants change lighting, angle and size, like separate camera captures.
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';

const demo = path.join(path.dirname(createRequire(import.meta.url).resolve('@vladmandic/face-api/package.json')), 'demo');
export const groupPhoto = path.join(demo, 'sample1.jpg');

// Face positions in the photo once it is 960 pixels wide.
const PEOPLE = {
  one: ['sample1.jpg', 207, 177, 89, 120],
  two: ['sample1.jpg', 738, 99, 101, 120],
  three: ['sample5.jpg', 393, 55, 78, 106],
};
const VARIANTS = [
  (image) => image,
  (image) => image.modulate({ brightness: 1.15 }),
  (image) => image.rotate(4, { background: '#444' }),
  (image) => image.modulate({ brightness: 0.85 }).blur(0.8),
];

export async function face(person, variant = 0) {
  const [file, x, y, width, height] = PEOPLE[person];
  const photo = await sharp(path.join(demo, file)).resize({ width: 960 }).toBuffer();
  // Head and shoulders, like a webcam. The detector misses faces that fill the frame.
  const crop = await sharp(photo).extract({
    left: Math.round(x - width * 0.9), top: Math.max(0, Math.round(y - height * 0.7)),
    width: Math.round(width * 2.8), height: Math.round(height * 2.4),
  }).resize({ height: 640 }).toBuffer();
  return VARIANTS[variant](sharp(crop)).jpeg({ quality: 92 }).toBuffer();
}

export const blankImage = () => sharp({ create: { width: 640, height: 480, channels: 3, background: '#8899aa' } }).jpeg().toBuffer();
