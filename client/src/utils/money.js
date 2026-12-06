/**
 * Money helpers.
 *
 * The API stores and returns money as whole numbers of minor units
 * (paise/cents): ₹1,250.50 is 125050. These helpers convert between that and
 * what people type and read. All supported currencies have 2 decimal places.
 */

const MAX_MAJOR_UNITS = 10_000_000_000; // ₹1,000 crore, matching the API limit

/**
 * Parses what the user typed ("1,250.50", "1250", "1250.5") into minor units.
 * Returns null for anything that isn't a valid non-negative amount with at most 2 decimals.
 */
export function toMinorUnits(input) {
  const text = String(input ?? '').replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  if (Number(whole) > MAX_MAJOR_UNITS) return null;
  // Integer arithmetic only, so 0.1 + 0.2 style float errors can't creep in.
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** Minor units → the plain number shown in an edit form ("1250.5" → "1250.50", whole amounts without decimals). */
export function toMajorInput(minor) {
  if (minor === null || minor === undefined) return '';
  const whole = Math.floor(minor / 100);
  const fraction = minor % 100;
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`;
}

const formatters = new Map();

/** 125050 + "INR" → "₹1,250.50"; whole amounts drop the decimals ("₹25,000"). */
export function formatMoney(minor, currency = 'INR') {
  const showDecimals = minor % 100 !== 0;
  const key = `${currency}:${showDecimals}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: showDecimals ? 2 : 0,
        maximumFractionDigits: 2,
      }),
    );
  }
  return formatters.get(key).format((minor ?? 0) / 100);
}

/** Percentage paid, 0–100, for progress bars. */
export function percentPaid(amountPaid, budget) {
  if (!budget) return 0;
  return Math.min(100, Math.round((amountPaid / budget) * 100));
}
