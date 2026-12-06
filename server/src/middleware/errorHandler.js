import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

/**
 * The one place errors become HTTP responses.
 *
 * Everything thrown anywhere (or passed to next(error)) ends up here and leaves
 * as the same JSON shape. Known error types are translated into helpful 4xx
 * responses; anything unexpected becomes a generic 500. The real error is
 * logged on the server, but its message and stack trace are never sent to
 * the client.
 */
// Express recognises error handlers by their four parameters, so `next` must stay.
export function errorHandler(error, req, res, next) {
  const apiError = toApiError(error);

  if (apiError.status >= 500 && !req.app.locals.config?.isTest) {
    console.error(error);
  }

  if (res.headersSent) return next(error);

  res.status(apiError.status).json({
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details?.length ? { details: apiError.details } : {}),
    },
  });
}

function toApiError(error) {
  if (error instanceof ApiError) return error;

  // Schema validation that zod didn't catch (a second line of defence).
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((issue) => ({ field: issue.path, message: issue.message }));
    return ApiError.badRequest('Please correct the highlighted fields', details);
  }

  if (error instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'INVALID_ID', `Invalid value for ${error.path}`);
  }

  // Unique index violation, e.g. two simultaneous registrations with one email.
  if (error?.code === 11000) {
    const field = Object.keys(error.keyValue ?? error.keyPattern ?? {})[0];
    if (field === 'email') {
      const message = 'An account with this email already exists';
      return ApiError.conflict('EMAIL_TAKEN', message, [{ field: 'email', message }]);
    }
    return ApiError.conflict('DUPLICATE', 'This record already exists');
  }

  // Errors raised by express.json() while reading the body.
  if (error?.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (error?.type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  return new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}
