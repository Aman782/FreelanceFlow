import { ApiError } from '../utils/ApiError.js';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

/**
 * The API only accepts JSON bodies (415 otherwise).
 *
 * Besides consistency, this is part of the CSRF defence: a plain HTML form on
 * another website can only submit form-encoded or text bodies, never JSON, so it
 * can't produce a request this API will accept. Requests without a body (e.g.
 * POST /auth/logout) have no Content-Type and pass through.
 */
export function enforceJson(req, _res, next) {
  if (METHODS_WITH_BODY.has(req.method) && req.headers['content-type'] && !req.is('application/json')) {
    return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Requests must be sent as JSON'));
  }
  next();
}
