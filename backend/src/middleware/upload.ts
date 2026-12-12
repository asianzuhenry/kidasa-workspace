import multer from 'multer';
import { ApiError } from '../utils/ApiError';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

// Files are held in memory, validated, processed with sharp and then stored; nothing is
// written to disk with the client's file name.
const storage = multer.memoryStorage();

const imageFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (!ALLOWED.has(file.mimetype)) {
    return cb(new ApiError(400, 'Only JPEG, PNG or WebP images are allowed', 'INVALID_FILE_TYPE'));
  }
  cb(null, true);
};

export const uploadImage = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

export const uploadImages = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 10 },
});
