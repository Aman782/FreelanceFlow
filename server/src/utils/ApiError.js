/**
 * An error the API intends to send to the client.
 *
 * Controllers and middleware `throw` these; the central errorHandler turns them
 * into the standard JSON shape:
 *   { "error": { "code": "...", "message": "...", "details": [{ "field", "message" }] } }
 *
 * `code` is stable and machine-readable (the frontend can branch on it);
 * `message` is human-readable; `details` carries per-field validation messages.
 */
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, 'VALIDATION_ERROR', message, details);
  }

  static unauthorized(message = 'Please log in to continue') {
    return new ApiError(401, 'UNAUTHORIZED', message);
  }

  /** Also used for records owned by someone else, so their existence is never revealed. */
  static notFound(resource = 'Resource') {
    return new ApiError(404, 'NOT_FOUND', `${resource} not found`);
  }

  static conflict(code, message, details) {
    return new ApiError(409, code, message, details);
  }
}

/** Shorthand for a 400 about one form field, e.g. fieldError('client', 'Select one of your clients'). */
export function fieldError(field, message) {
  return ApiError.badRequest(message, [{ field, message }]);
}
