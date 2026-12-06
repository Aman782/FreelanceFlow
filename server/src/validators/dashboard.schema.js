import { z } from 'zod';
import { blankToUndefined, dateOnly } from './common.schema.js';

export const summaryQuery = z.object({
  today: blankToUndefined(dateOnly('today').optional()),
});
