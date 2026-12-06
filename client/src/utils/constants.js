/** Mirrors server/src/utils/constants.js. Labels and colours live here, on the client. */
export const PROJECT_STATUSES = [
  { value: 'lead', label: 'Lead', tone: 'slate' },
  { value: 'active', label: 'Active', tone: 'indigo' },
  { value: 'on_hold', label: 'On hold', tone: 'amber' },
  { value: 'completed', label: 'Completed', tone: 'emerald' },
  { value: 'cancelled', label: 'Cancelled', tone: 'rose' },
];

export const STATUS_BY_VALUE = Object.fromEntries(PROJECT_STATUSES.map((status) => [status.value, status]));

export const CURRENCIES = [
  { code: 'INR', label: 'Indian Rupee (₹)' },
  { code: 'USD', label: 'US Dollar ($)' },
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'GBP', label: 'British Pound (£)' },
  { code: 'AUD', label: 'Australian Dollar (A$)' },
  { code: 'CAD', label: 'Canadian Dollar (C$)' },
  { code: 'SGD', label: 'Singapore Dollar (S$)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
];

export const PAGE_SIZE = 10;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
