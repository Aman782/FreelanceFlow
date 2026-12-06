import { ApiError } from '../utils/ApiError.js';

const PARTS = ['params', 'query', 'body'];

/**
 * validate({ params?, query?, body? }) → middleware.
 *
 * Parses each part of the request with its zod schema. On success the parsed,
 * typed, stripped values are stored on `req.valid.{params,query,body}` and
 * controllers read ONLY from there, never from raw req.body / req.query.
 * (Express 5 makes req.query read-only, which is another reason to store the
 * parsed copy separately.)
 *
 * On failure: 400 with one message per field, e.g.
 *   { field: "email", message: "Enter a valid email address" }
 */
export function validate(schemas) {
  return function validateRequest(req, _res, next) {
    const valid = {};
    const details = [];

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      // Express 5 leaves req.body undefined when there's no JSON body.
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
        continue;
      }
      for (const issue of result.error.issues) {
        const field = issue.path.length > 0 ? issue.path.join('.') : part;
        // Keep the first message per field: that's the one a form shows.
        if (!details.some((detail) => detail.field === field)) {
          details.push({ field, message: issue.message });
        }
      }
    }

    if (details.length > 0) {
      return next(ApiError.badRequest('Please correct the highlighted fields', details));
    }
    req.valid = valid;
    next();
  };
}
