/**
 * Domain constants shared by models, validators and controllers.
 * One definition each, so the database, the API and the dashboard can't disagree.
 */

export const PROJECT_STATUSES = ['lead', 'active', 'on_hold', 'completed', 'cancelled'];

/**
 * Statuses that represent agreed work. Only these count towards the dashboard's
 * budget and pending-payment totals: leads aren't agreed yet, cancelled work won't be paid.
 */
export const COMMITTED_STATUSES = ['active', 'on_hold', 'completed'];

export const FOLLOW_UP_STATUSES = ['pending', 'done'];

/** Supported account currencies. All use 2 minor-unit digits (paise, cents…). */
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'AED'];

/** Deliberately simple: catches typos without rejecting unusual but valid addresses. */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Largest money value accepted, in minor units (₹1,000 crore). Well inside Number.MAX_SAFE_INTEGER. */
export const MAX_MONEY = 1_000_000_000_000;

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;
