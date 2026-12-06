import { Router } from 'express';
import {
  createClient,
  deleteClient,
  getClient,
  listClients,
  updateClient,
} from '../controllers/client.controller.js';
import { validate } from '../middleware/validate.js';
import { clientIdParams, createClientBody, listClientsQuery, updateClientBody } from '../validators/client.schema.js';

// Mounted behind requireAuth in routes/index.js.
export const clientRouter = Router();

clientRouter.get('/', validate({ query: listClientsQuery }), listClients);
clientRouter.post('/', validate({ body: createClientBody }), createClient);
clientRouter.get('/:id', validate({ params: clientIdParams }), getClient);
clientRouter.patch('/:id', validate({ params: clientIdParams, body: updateClientBody }), updateClient);
clientRouter.delete('/:id', validate({ params: clientIdParams }), deleteClient);
