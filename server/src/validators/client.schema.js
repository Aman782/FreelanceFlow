import { z } from 'zod';
import {
  atLeastOneField,
  idParams,
  optionalEmail,
  optionalText,
  pageQuery,
  requiredText,
  searchQuery,
  sortQuery,
} from './common.schema.js';

const clientFields = {
  name: requiredText('Name', 100),
  company: optionalText('Company', 120).optional(),
  email: optionalEmail.optional(),
  phone: optionalText('Phone', 30)
    .regex(/^[0-9+()\-.\s]*$/, 'Phone can only contain digits, spaces and + ( ) - .')
    .optional(),
  notes: optionalText('Notes', 1000).optional(),
};

export const createClientBody = z.object(clientFields);
export const updateClientBody = atLeastOneField(z.object(clientFields).partial());

export const clientIdParams = idParams('Client id');

export const CLIENT_SORTS = ['-createdAt', 'createdAt', 'name', '-name'];

export const listClientsQuery = z.object({
  search: searchQuery,
  ...pageQuery,
  sort: sortQuery(CLIENT_SORTS, '-createdAt'),
});
