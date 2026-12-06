import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, parseDateOnly, todayUtc } from '../../src/utils/dates.js';
import { escapeRegex } from '../../src/utils/escapeRegex.js';
import { buildPageMeta, pageToSkip } from '../../src/utils/pagination.js';

describe('parseDateOnly', () => {
  it('parses a calendar date to UTC midnight', () => {
    assert.equal(parseDateOnly('2026-12-06').toISOString(), '2026-12-06T00:00:00.000Z');
    assert.equal(parseDateOnly('2028-02-29').toISOString(), '2028-02-29T00:00:00.000Z'); // leap day
  });

  it('rejects impossible dates instead of rolling them over', () => {
    for (const value of ['2026-02-30', '2026-13-01', '2026-00-10', '2027-02-29', '2026-04-31']) {
      assert.equal(parseDateOnly(value), null, `${value} should be rejected`);
    }
  });

  it('rejects other formats and out-of-range years', () => {
    for (const value of ['06-12-2026', '2026/12/06', '2026-12-06T10:00:00Z', '', '0099-01-01', 20261206, null]) {
      assert.equal(parseDateOnly(value), null, `${value} should be rejected`);
    }
  });
});

describe('todayUtc / addDays', () => {
  it('returns midnight UTC of the current UTC day', () => {
    assert.equal(todayUtc(new Date('2026-12-06T23:59:59Z')).toISOString(), '2026-12-06T00:00:00.000Z');
  });

  it('adds whole days', () => {
    assert.equal(addDays(new Date('2026-12-30T00:00:00Z'), 7).toISOString(), '2027-01-06T00:00:00.000Z');
  });
});

describe('escapeRegex', () => {
  it('makes special characters literal', () => {
    const input = 'a.b*c+(d)?[e]{f}|g^h$i\\j';
    const pattern = new RegExp(escapeRegex(input));
    assert.ok(pattern.test(`prefix ${input} suffix`));
    assert.ok(!new RegExp(escapeRegex('a.b')).test('axb'));
  });
});

describe('pagination', () => {
  it('converts pages to skip counts', () => {
    assert.equal(pageToSkip({ page: 1, limit: 10 }), 0);
    assert.equal(pageToSkip({ page: 3, limit: 25 }), 50);
  });

  it('builds list metadata with at least one page', () => {
    assert.deepEqual(buildPageMeta({ page: 2, limit: 10 }, 42), { page: 2, limit: 10, total: 42, totalPages: 5 });
    assert.equal(buildPageMeta({ page: 1, limit: 10 }, 0).totalPages, 1);
  });
});
