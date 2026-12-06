import { ApiError } from '../utils/ApiError.js';

/** Any /api path that no router handled → standard JSON 404. */
export function notFound(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}
