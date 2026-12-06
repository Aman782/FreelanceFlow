import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { enforceJson } from './middleware/enforceJson.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { createApiRouter } from './routes/index.js';

/**
 * Builds and returns the Express application WITHOUT starting a server.
 *
 * server.js calls app.listen() for real use; tests hand the app straight to
 * supertest. Keeping "build the app" separate from "run the app" is what
 * makes the API testable.
 *
 * `config` is the validated object from config/env.js. It's stored on
 * app.locals so middleware and controllers can read it as
 * req.app.locals.config, which lets tests run apps with different configs
 * side by side.
 */
export function createApp(config) {
  const app = express();
  app.locals.config = config;

  // Number of proxies (Render's load balancer, the static-site rewrite) whose
  // X-Forwarded-* headers we trust, so req.ip is the real client IP.
  app.set('trust proxy', config.trustProxyHops);

  // Security headers (no-sniff, frame protection, HSTS, etc.).
  app.use(helmet());

  // Request parsing. The body size limit stops a client tying up the server with a huge payload.
  app.use('/api', enforceJson);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', createApiRouter(config));

  // Fallbacks: unknown /api routes, then the single error handler (must be last).
  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}
