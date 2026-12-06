import { Router } from 'express';
import {
  createFollowUp,
  deleteFollowUp,
  listFollowUps,
  updateFollowUp,
} from '../controllers/followUp.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createFollowUpBody,
  followUpIdParams,
  listFollowUpsQuery,
  updateFollowUpBody,
} from '../validators/followUp.schema.js';

// Mounted behind requireAuth in routes/index.js.
export const followUpRouter = Router();

followUpRouter.get('/', validate({ query: listFollowUpsQuery }), listFollowUps);
followUpRouter.post('/', validate({ body: createFollowUpBody }), createFollowUp);
followUpRouter.patch('/:id', validate({ params: followUpIdParams, body: updateFollowUpBody }), updateFollowUp);
followUpRouter.delete('/:id', validate({ params: followUpIdParams }), deleteFollowUp);
