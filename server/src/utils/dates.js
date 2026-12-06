/**
 * Date-only helpers.
 *
 * Due dates, start dates and follow-up dates are calendar days, not moments in
 * time. They are stored as midnight UTC of that day ("2026-12-06" →
 * 2026-12-06T00:00:00.000Z), so the day never shifts when viewed from a
 * different timezone.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" → Date at UTC midnight, or null if the text isn't a real calendar date. */
export function parseDateOnly(value) {
  if (typeof value !== 'string') return null;
  const match = DATE_ONLY.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2999) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC silently rolls invalid days over (Feb 30 → Mar 2), so confirm the parts survived.
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

/** Today's date (in UTC) as a date-only value. Used when the browser doesn't send its local date. */
export function todayUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}
