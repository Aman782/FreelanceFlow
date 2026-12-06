import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loginBody, registerBody } from '../../src/validators/auth.schema.js';
import { createClientBody, listClientsQuery, updateClientBody } from '../../src/validators/client.schema.js';
import { createFollowUpBody, listFollowUpsQuery } from '../../src/validators/followUp.schema.js';
import { addPaymentBody, createProjectBody, updateProjectBody } from '../../src/validators/project.schema.js';

const ID = 'a'.repeat(24);

/** field → first message, for compact assertions */
function errorsOf(result) {
  assert.equal(result.success, false, 'expected validation to fail');
  const errors = {};
  for (const issue of result.error.issues) errors[issue.path.join('.')] ??= issue.message;
  return errors;
}

describe('auth validators', () => {
  it('normalises email and strips unknown fields', () => {
    const result = registerBody.safeParse({ name: ' Asha ', email: ' ASHA@Example.COM ', password: 'password123', owner: ID, isAdmin: true });
    assert.equal(result.success, true);
    assert.deepEqual(result.data, { name: 'Asha', email: 'asha@example.com', password: 'password123' });
  });

  it('reports every missing field with a readable message', () => {
    assert.deepEqual(errorsOf(registerBody.safeParse({})), {
      name: 'Name is required',
      email: 'Email is required',
      password: 'Password is required',
    });
  });

  it('enforces password length, including the 72-byte bcrypt limit', () => {
    assert.equal(errorsOf(registerBody.safeParse({ name: 'Asha', email: 'a@b.co', password: 'short' })).password, 'Password must be at least 8 characters');
    assert.equal(errorsOf(registerBody.safeParse({ name: 'Asha', email: 'a@b.co', password: '€'.repeat(25) })).password, 'Password is too long');
  });

  it('rejects unsupported currencies', () => {
    assert.ok(errorsOf(registerBody.safeParse({ name: 'Asha', email: 'a@b.co', password: 'password123', currency: 'XYZ' })).currency);
  });

  it('rejects objects where text is expected (operator injection)', () => {
    assert.ok(errorsOf(loginBody.safeParse({ email: { $gt: '' }, password: { $gt: '' } })).email);
  });
});

describe('client validators', () => {
  it('allows empty optional fields but validates non-empty email', () => {
    assert.equal(createClientBody.safeParse({ name: 'A', email: '', phone: '' }).success, true);
    assert.equal(errorsOf(createClientBody.safeParse({ name: 'A', email: 'not-an-email' })).email, 'Enter a valid email address');
  });

  it('validates phone characters', () => {
    assert.equal(createClientBody.safeParse({ name: 'A', phone: '+91 (98765) 43210' }).success, true);
    assert.ok(errorsOf(createClientBody.safeParse({ name: 'A', phone: 'call me' })).phone);
  });

  it('requires at least one field on update', () => {
    assert.equal(errorsOf(updateClientBody.safeParse({}))[''], 'Provide at least one field to update');
    assert.equal(updateClientBody.safeParse({ notes: 'VIP' }).success, true);
  });

  it('applies query defaults and treats blank params as absent', () => {
    const { data } = listClientsQuery.safeParse({ search: '', page: '', sort: '' });
    assert.equal(data.search, undefined);
    assert.equal(data.page, 1);
    assert.equal(data.limit, 10);
    assert.equal(data.sort, '-createdAt');
  });

  it('rejects unknown sort fields and oversized pages', () => {
    const errors = errorsOf(listClientsQuery.safeParse({ sort: 'passwordHash', limit: '1000' }));
    assert.ok(errors.sort);
    assert.ok(errors.limit);
  });
});

describe('project validators', () => {
  it('converts dates and allows clearing them', () => {
    const result = createProjectBody.safeParse({ client: ID, title: 'Site', budget: 125050, startDate: '2026-12-01', dueDate: '' });
    assert.equal(result.success, true);
    assert.equal(result.data.startDate.toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(result.data.dueDate, null);
    assert.equal(updateProjectBody.safeParse({ dueDate: null }).data.dueDate, null);
  });

  it('rejects fractional money, bad ids, impossible dates and unknown statuses', () => {
    const errors = errorsOf(createProjectBody.safeParse({ client: 'nope', title: '', budget: 10.5, startDate: '2026-02-30', status: 'paused' }));
    assert.deepEqual(Object.keys(errors).sort(), ['budget', 'client', 'startDate', 'status', 'title']);
  });

  it('requires payments to be positive whole numbers', () => {
    assert.ok(errorsOf(addPaymentBody.safeParse({ amount: 0 })).amount);
    assert.ok(errorsOf(addPaymentBody.safeParse({ amount: -5 })).amount);
    assert.equal(addPaymentBody.safeParse({ amount: 100, paidOn: '2026-12-01' }).success, true);
  });
});

describe('follow-up validators', () => {
  it("treats '' project as no project", () => {
    const result = createFollowUpBody.safeParse({ client: ID, project: '', dueDate: '2026-12-10', note: 'Call about invoice' });
    assert.equal(result.success, true);
    assert.equal(result.data.project, null);
  });

  it('requires client, date and note', () => {
    const errors = errorsOf(createFollowUpBody.safeParse({}));
    assert.ok(errors.client && errors.dueDate && errors.note);
  });

  it('parses list filters', () => {
    const result = listFollowUpsQuery.safeParse({ range: 'overdue', today: '2026-12-06' });
    assert.equal(result.data.range, 'overdue');
    assert.equal(result.data.today.toISOString(), '2026-12-06T00:00:00.000Z');
    assert.equal(listFollowUpsQuery.safeParse({}).data.range, 'all');
  });
});
