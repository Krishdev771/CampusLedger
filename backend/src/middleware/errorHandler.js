import { AppError } from '../utils/errors.js';

const DATABASE_ERRORS = {
  ER_DUP_ENTRY: [409, 'DUPLICATE', 'A record with the same details already exists.'],
  ER_ROW_IS_REFERENCED_2: [409, 'IN_USE', 'This record is in use by other data and cannot be deleted.'],
  ER_NO_REFERENCED_ROW_2: [400, 'INVALID_REFERENCE', 'A selected related record does not exist.'],
  ER_CHECK_CONSTRAINT_VIOLATED: [400, 'INVALID_VALUE', 'One of the values is not allowed.'],
};

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'This endpoint does not exist.' } });
}

// Express recognises error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  let { status = 500, code, message, details } = error;
  if (error instanceof AppError) {
    // Already safe to show.
  } else if (DATABASE_ERRORS[error.code]) {
    [status, code, message] = DATABASE_ERRORS[error.code];
  } else if (error.name === 'MulterError') {
    [status, code] = [400, 'UPLOAD_ERROR'];
    message = error.code === 'LIMIT_FILE_SIZE' ? 'The image is larger than 4 MB.' : 'The upload was not accepted.';
  } else if (error.type === 'entity.parse.failed') {
    [status, code, message] = [400, 'INVALID_JSON', 'The request body is not valid JSON.'];
  } else {
    console.error(error);
    [status, code, message, details] = [500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.', undefined];
  }
  res.status(status).json({ error: { code, message, details } });
}
