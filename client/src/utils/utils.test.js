import { describe, expect, it } from 'vitest';
import { daysFromToday, formatDay, relativeDayLabel, toDateInput, todayISO } from './dates.js';
import { formatMoney, percentPaid, toMajorInput, toMinorUnits } from './money.js';

describe('money', () => {
  it('parses typed amounts into minor units without float errors', () => {
    expect(toMinorUnits('1250.50')).toBe(125050);
    expect(toMinorUnits('1,25,000')).toBe(12500000);
    expect(toMinorUnits('0.1')).toBe(10);
    expect(toMinorUnits('19.99')).toBe(1999);
    expect(toMinorUnits('25000')).toBe(2500000);
  });

  it('rejects invalid amounts', () => {
    for (const value of ['', 'abc', '-5', '1.234', '1e5', '12.']) {
      expect(toMinorUnits(value), value).toBeNull();
    }
  });

  it('converts minor units back to form input text', () => {
    expect(toMajorInput(125050)).toBe('1250.50');
    expect(toMajorInput(2500000)).toBe('25000');
    expect(toMajorInput(5)).toBe('0.05');
  });

  it('formats INR with Indian digit grouping', () => {
    expect(formatMoney(12500000, 'INR')).toBe('₹1,25,000');
    expect(formatMoney(125050, 'INR')).toBe('₹1,250.50');
    expect(formatMoney(150000, 'USD')).toBe('$1,500');
  });

  it('caps progress at 100%', () => {
    expect(percentPaid(50, 200)).toBe(25);
    expect(percentPaid(0, 0)).toBe(0);
    expect(percentPaid(300, 200)).toBe(100);
  });
});

describe('dates', () => {
  const now = new Date(2026, 11, 10, 22, 30); // 10 Dec 2026, 10:30 pm local time

  it("uses the user's local calendar day for today", () => {
    expect(todayISO(now)).toBe('2026-12-10');
  });

  it('reads date-only values in UTC so the day never shifts', () => {
    expect(toDateInput('2026-12-06T00:00:00.000Z')).toBe('2026-12-06');
    expect(formatDay('2026-12-06T00:00:00.000Z')).toBe('6 Dec 2026');
    expect(formatDay(null)).toBe('—');
  });

  it('labels days relative to today', () => {
    expect(daysFromToday('2026-12-10T00:00:00.000Z', now)).toBe(0);
    expect(relativeDayLabel('2026-12-10T00:00:00.000Z', now)).toBe('Today');
    expect(relativeDayLabel('2026-12-11T00:00:00.000Z', now)).toBe('Tomorrow');
    expect(relativeDayLabel('2026-12-14T00:00:00.000Z', now)).toBe('In 4 days');
    expect(relativeDayLabel('2026-12-09T00:00:00.000Z', now)).toBe('1 day overdue');
    expect(relativeDayLabel('2026-12-01T00:00:00.000Z', now)).toBe('9 days overdue');
  });
});
