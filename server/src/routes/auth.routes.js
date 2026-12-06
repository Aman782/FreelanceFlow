import { Router } from 'express';
import { login, logout, me, register } from '../controllers/auth.controller.js';
import { createAuthRateLimiter } from '../middleware/rateLimiters.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { loginBody, registerBody } from '../validators/auth.schema.js';

/** A factory (not a module-level router) because the rate limiter needs config. */
export function createAuthRouter(config) {
  const router = Router();
  const limiter = createAuthRateLimiter(config);

  router.post('/register', limiter, validate({ body: registerBody }), register);
  router.post('/login', limiter, validate({ body: loginBody }), login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);

  return router;
}
