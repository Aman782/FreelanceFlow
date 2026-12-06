import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { AUTH_COOKIE, clearAuthCookie, verifyAuthToken } from '../utils/authCookie.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;

/**
 * Protects private routes.
 *
 * Reads the JWT from the HTTP-only cookie, verifies its signature and expiry,
 * then loads the user from the database. Loading the user (rather than trusting
 * the token alone) means a deleted account loses access immediately.
 * On success `req.user` is the Mongoose user document; every controller uses
 * `req.user._id` as the owner filter.
 *
 * Express 5 forwards errors thrown in async middleware to the error handler,
 * so there's no try/catch boilerplate here.
 */
export async function requireAuth(req, res, next) {
  const { config } = req.app.locals;
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = verifyAuthToken(token, config);
  } catch {
    clearAuthCookie(res, config);
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }

  const user = typeof payload.sub === 'string' && OBJECT_ID.test(payload.sub) ? await User.findById(payload.sub) : null;
  if (!user) {
    clearAuthCookie(res, config);
    throw ApiError.unauthorized();
  }

  req.user = user;
  next();
}
