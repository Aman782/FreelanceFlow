import { z } from 'zod';
import { CURRENCIES } from '../utils/constants.js';
import { requiredEmail, requiredText } from './common.schema.js';

// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected
// rather than silently truncated.
const MAX_PASSWORD_BYTES = 72;

const newPassword = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES, 'Password is too long');

export const registerBody = z.object({
  name: requiredText('Name', 60).min(2, 'Name must be at least 2 characters'),
  email: requiredEmail,
  password: newPassword,
  currency: z.enum(CURRENCIES, { error: 'Choose a supported currency' }).optional(),
});

export const loginBody = z.object({
  email: requiredEmail,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200, 'Password is too long'),
});
