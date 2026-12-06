import { Router } from 'express';
import { getSummary } from '../controllers/dashboard.controller.js';
import { validate } from '../middleware/validate.js';
import { summaryQuery } from '../validators/dashboard.schema.js';

// Mounted behind requireAuth in routes/index.js.
export const dashboardRouter = Router();

dashboardRouter.get('/summary', validate({ query: summaryQuery }), getSummary);
