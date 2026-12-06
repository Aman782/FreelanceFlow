/**
 * Date helpers.
 *
 * Due dates, start dates and payment dates are calendar days. The API sends
 * them as UTC midnight ("2026-12-06T00:00:00.000Z"), so we always read and
 * format their UTC parts. That way 6 December shows as 6 December in every
 * timezone. Timestamps like `createdAt` are real moments and use local time.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (value) => String(value).padStart(2, '0');

/** Today in the user's own timezone, as "YYYY-MM-DD". Sent to the API as `today`. */
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** API date → value for <input type="date"> ("" when empty). */
export function toDateInput(value) {
  return value ? String(value).slice(0, 10) : '';
}

const dayFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const timestampFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Date-only value → "6 Dec 2026". */
export function formatDay(value) {
  return value ? dayFormatter.format(new Date(value)) : '—';
}

/** Timestamp (createdAt etc.) → "6 Dec 2026" in local time. */
export function formatTimestamp(value) {
  return value ? timestampFormatter.format(new Date(value)) : '—';
}

/** Whole days from today (local) to a date-only value: 0 = today, negative = past. */
export function daysFromToday(value, now = new Date()) {
  const target = Date.parse(`${toDateInput(value)}T00:00:00Z`);
  const today = Date.parse(`${todayISO(now)}T00:00:00Z`);
  return Math.round((target - today) / DAY_MS);
}

/** "Today", "Tomorrow", "In 5 days", "Yesterday", "3 days overdue". */
export function relativeDayLabel(value, now = new Date()) {
  const days = daysFromToday(value, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return '1 day overdue';
  if (days < 0) return `${-days} days overdue`;
  if (days < 7) return `In ${days} days`;
  return formatDay(value);
}
