import multer from 'multer';
import { badRequest } from '../utils/errors.js';

const upload = multer({
  storage: multer.memoryStorage(), // frames reach the disk only after encryption
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, done) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    done(allowed ? null : badRequest('Only JPEG, PNG or WebP images are accepted.'), allowed);
  },
});

export const uploadImage = [
  upload.single('image'),
  (req, res, next) => {
    if (!req.file) throw badRequest('An image is required.');
    next();
  },
];
