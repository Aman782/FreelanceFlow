import { z } from 'zod';
import { PROJECT_STATUSES } from '../utils/constants.js';
import {
  atLeastOneField,
  blankToUndefined,
  dateOnly,
  idParams,
  money,
  nullableDateOnly,
  objectId,
  optionalText,
  pageQuery,
  requiredText,
  searchQuery,
  sortQuery,
} from './common.schema.js';

const status = z.enum(PROJECT_STATUSES, { error: 'Choose a valid status' });

const projectFields = {
  client: objectId('Client'),
  title: requiredText('Title', 150),
  description: optionalText('Description', 2000).optional(),
  status: status.optional(),
  budget: money('Budget').optional(),
  startDate: nullableDateOnly('Start date').optional(),
  dueDate: nullableDateOnly('Due date').optional(),
};

export const createProjectBody = z.object(projectFields);
export const updateProjectBody = atLeastOneField(z.object(projectFields).partial());

export const projectIdParams = idParams('Project id');

export const PROJECT_SORTS = ['-createdAt', 'createdAt', 'title', '-title', 'dueDate', '-dueDate', 'budget', '-budget'];

export const listProjectsQuery = z.object({
  status: blankToUndefined(status.optional()),
  client: blankToUndefined(objectId('Client').optional()),
  search: searchQuery,
  ...pageQuery,
  sort: sortQuery(PROJECT_SORTS, '-createdAt'),
});

export const addPaymentBody = z.object({
  amount: money('Amount').min(1, 'Amount must be greater than zero'),
  paidOn: dateOnly('Payment date').optional(),
  note: optionalText('Note', 200).optional(),
});

export const paymentParams = z.object({
  id: objectId('Project id'),
  paymentId: objectId('Payment id'),
});
