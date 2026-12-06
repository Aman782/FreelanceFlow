import { z } from 'zod';
import { FOLLOW_UP_STATUSES } from '../utils/constants.js';
import {
  atLeastOneField,
  blankToUndefined,
  dateOnly,
  idParams,
  objectId,
  pageQuery,
  requiredText,
} from './common.schema.js';

const status = z.enum(FOLLOW_UP_STATUSES, { error: 'Choose a valid status' });

const followUpFields = {
  client: objectId('Client'),
  // '' or null → "not linked to a project"
  project: z.preprocess((value) => (value === '' ? null : value), objectId('Project').nullable()).optional(),
  dueDate: dateOnly('Due date'),
  note: requiredText('Note', 500),
  status: status.optional(),
};

export const createFollowUpBody = z.object(followUpFields);
export const updateFollowUpBody = atLeastOneField(z.object(followUpFields).partial());

export const followUpIdParams = idParams('Follow-up id');

/**
 * range:
 *  - upcoming: pending, due today or later
 *  - overdue:  pending, due before today
 *  - all:      everything (optionally filtered by status)
 * today: the browser's local date, so "overdue" matches the user's calendar.
 */
export const listFollowUpsQuery = z.object({
  range: blankToUndefined(z.enum(['all', 'upcoming', 'overdue']).default('all')),
  status: blankToUndefined(status.optional()),
  client: blankToUndefined(objectId('Client').optional()),
  project: blankToUndefined(objectId('Project').optional()),
  today: blankToUndefined(dateOnly('today').optional()),
  ...pageQuery,
});
