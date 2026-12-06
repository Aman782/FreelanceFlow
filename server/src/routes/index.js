import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { createAuthRouter } from './auth.routes.js';
import { clientRouter } from './client.routes.js';
import { dashboardRouter } from './dashboard.routes.js';
import { followUpRouter } from './followUp.routes.js';
import { healthRouter } from './health.routes.js';
import { projectRouter } from './project.routes.js';

/**
 * The complete URL map of the API, mounted at /api in app.js.
 *
 * requireAuth is applied here, at mount time, to whole resource routers, so
 * a new private route can't accidentally be left unprotected.
 */
export function createApiRouter(config) {
  const router = Router();

  // Public
  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter(config)); // /me is protected inside

  // Private: everything below requires a valid session
  router.use('/dashboard', requireAuth, dashboardRouter);
  router.use('/clients', requireAuth, clientRouter);
  router.use('/projects', requireAuth, projectRouter);
  router.use('/follow-ups', requireAuth, followUpRouter);

  return router;
}
