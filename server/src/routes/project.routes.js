import { Router } from 'express';
import {
  addPayment,
  createProject,
  deletePayment,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from '../controllers/project.controller.js';
import { validate } from '../middleware/validate.js';
import {
  addPaymentBody,
  createProjectBody,
  listProjectsQuery,
  paymentParams,
  projectIdParams,
  updateProjectBody,
} from '../validators/project.schema.js';

// Mounted behind requireAuth in routes/index.js.
export const projectRouter = Router();

projectRouter.get('/', validate({ query: listProjectsQuery }), listProjects);
projectRouter.post('/', validate({ body: createProjectBody }), createProject);
projectRouter.get('/:id', validate({ params: projectIdParams }), getProject);
projectRouter.patch('/:id', validate({ params: projectIdParams, body: updateProjectBody }), updateProject);
projectRouter.delete('/:id', validate({ params: projectIdParams }), deleteProject);

projectRouter.post('/:id/payments', validate({ params: projectIdParams, body: addPaymentBody }), addPayment);
projectRouter.delete('/:id/payments/:paymentId', validate({ params: paymentParams }), deletePayment);
