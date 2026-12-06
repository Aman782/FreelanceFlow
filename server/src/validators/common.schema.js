import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, EMAIL_REGEX, MAX_MONEY, MAX_PAGE_SIZE } from '../utils/constants.js';
import { parseDateOnly } from '../utils/dates.js';

/**
 * Reusable zod building blocks.
 *
 * Every request body, query string and URL parameter is parsed by a zod schema
 * before a controller runs (see middleware/validate.js). Parsing does three jobs:
 *  1. rejects bad input with a clear per-field message (400)
 *  2. strips unknown keys, so a client can't sneak in fields like `owner`
 *  3. converts types: "2" → 2 for query numbers, "2026-12-06" → Date
 * Because every value reaching a query is a plain string, number or Date,
 * MongoDB operator injection (e.g. { "$gt": "" }) is impossible.
 */

/** Message for a missing value vs. a value of the wrong type. */
const typeError = (label, expected) => (issue) =>
  issue.input === undefined ? `${label} is required` : `${label} must be ${expected}`;

/** In query strings, `?status=` means "no filter", not "filter by empty string". */
export const blankToUndefined = (schema) => z.preprocess((value) => (value === '' ? undefined : value), schema);

export const objectId = (label) =>
  z.string({ error: typeError(label, 'a valid id') }).regex(/^[a-f\d]{24}$/i, `${label} is not a valid id`);

export const requiredText = (label, max) =>
  z
    .string({ error: typeError(label, 'text') })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

/** Optional free text; '' is allowed and means "empty". */
export const optionalText = (label, max) =>
  z
    .string({ error: typeError(label, 'text') })
    .trim()
    .max(max, `${label} must be at most ${max} characters`);

export const requiredEmail = z
  .string({ error: typeError('Email', 'text') })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(254, 'Email is too long')
  .regex(EMAIL_REGEX, 'Enter a valid email address');

export const optionalEmail = z
  .string({ error: typeError('Email', 'text') })
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .refine((value) => value === '' || EMAIL_REGEX.test(value), 'Enter a valid email address');

/** Money in minor units: a whole, non-negative number. */
export const money = (label) =>
  z
    .number({ error: typeError(label, 'a number') })
    .int(`${label} must be a whole number of minor units`)
    .min(0, `${label} can't be negative`)
    .max(MAX_MONEY, `${label} is too large`);

/** "YYYY-MM-DD" → Date at UTC midnight. */
export const dateOnly = (label) =>
  z.string({ error: typeError(label, 'a date') }).transform((value, ctx) => {
    const date = parseDateOnly(value);
    if (!date) {
      ctx.addIssue({ code: 'custom', message: `${label} must be a valid date (YYYY-MM-DD)` });
      return z.NEVER;
    }
    return date;
  });

/** A date that can be cleared: '' or null both mean "no date" and become null. */
export const nullableDateOnly = (label) =>
  z.preprocess((value) => (value === '' ? null : value), dateOnly(label).nullable());

export const pageQuery = {
  page: blankToUndefined(z.coerce.number().int().min(1).max(10_000).default(1)),
  limit: blankToUndefined(z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE)),
};

export const searchQuery = blankToUndefined(z.string().trim().max(100, 'Search text is too long').optional());

/** `sort` accepts only listed values, so users can't sort by arbitrary (unindexed) fields. */
export const sortQuery = (values, fallback) => blankToUndefined(z.enum(values).default(fallback));

export const idParams = (label) => z.object({ id: objectId(label) });

/** PATCH bodies must change something. */
export const atLeastOneField = (schema) =>
  schema.refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to update' });
