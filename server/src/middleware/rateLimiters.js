import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

/**
 * Limits login and registration attempts per IP address, which slows down
 * password guessing. Created per app instance (not at module level) so each
 * test app gets a fresh counter.
 *
 * Behind Render's proxies the real client IP comes from X-Forwarded-For, which
 * Express only trusts when `trust proxy` is set (TRUST_PROXY_HOPS in config).
 */
export function createAuthRateLimiter(config) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimitMax,
    standardHeaders: 'draft-7', // RateLimit header tells clients how long to wait
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Please wait a few minutes and try again.'));
    },
  });
}
