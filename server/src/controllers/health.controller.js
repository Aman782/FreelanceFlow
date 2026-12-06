import { databaseStatus } from '../config/db.js';

/**
 * GET /api/health (public)
 *
 * Used by Render's health check and by the frontend to detect that the API is
 * up. Returns 503 when the database isn't connected, so Render knows the
 * instance can't serve real requests.
 */
export function getHealth(_req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    data: {
      status: healthy ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}
