/** An error that is safe to show to the user, with its HTTP status. */
export class AppError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, code = 'BAD_REQUEST', details) => new AppError(400, message, code, details);
export const unauthorised = (message = 'Please sign in to continue.') => new AppError(401, message, 'UNAUTHORISED');
export const forbidden = (message = 'You do not have access to this resource.') => new AppError(403, message, 'FORBIDDEN');
export const notFound = (message = 'Not found.') => new AppError(404, message, 'NOT_FOUND');
export const conflict = (message, code = 'CONFLICT', details) => new AppError(409, message, code, details);
