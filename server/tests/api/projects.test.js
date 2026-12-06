import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createProject, createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

const fieldsOf = (res) => res.body.error.details.map((detail) => detail.field);

describe('Creating projects', () => {
  it('creates a project linked to the client', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent, { name: 'Ravi' });

    const res = await agent
      .post('/api/projects')
      .send({ client: client.id, title: 'Logo design', budget: 2_500_000, startDate: '2026-12-01', dueDate: '2026-12-20' })
      .expect(201);

    const project = res.body.data;
    assert.equal(project.status, 'lead', 'defaults to lead');
    assert.equal(project.budget, 2_500_000);
    assert.equal(project.amountPaid, 0);
    assert.equal(project.balanceDue, 2_500_000);
    assert.deepEqual(project.payments, []);
    assert.equal(project.client.id, client.id);
    assert.equal(project.client.name, 'Ravi');
    assert.equal(project.startDate, '2026-12-01T00:00:00.000Z');
  });

  it("rejects a client that doesn't exist or belongs to someone else", async () => {
    const { agent } = await registerUser(app);
    const other = await registerUser(app);
    const othersClient = await createClient(other.agent);

    for (const clientId of ['0123456789abcdef01234567', othersClient.id]) {
      const res = await agent.post('/api/projects').send({ client: clientId, title: 'Sneaky' }).expect(400);
      assert.deepEqual(fieldsOf(res), ['client']);
    }
  });

  it('rejects a due date before the start date', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    const res = await agent
      .post('/api/projects')
      .send({ client: client.id, title: 'Backwards', startDate: '2026-12-20', dueDate: '2026-12-01' })
      .expect(400);
    assert.deepEqual(fieldsOf(res), ['dueDate']);
  });

  it('rejects fractional and negative budgets', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    for (const budget of [10.5, -100]) {
      const res = await agent.post('/api/projects').send({ client: client.id, title: 'Odd', budget }).expect(400);
      assert.deepEqual(fieldsOf(res), ['budget']);
    }
  });
});

describe('Listing projects', () => {
  it('filters by status, client and title', async () => {
    const { agent } = await registerUser(app);
    const ravi = await createClient(agent, { name: 'Ravi' });
    const meera = await createClient(agent, { name: 'Meera' });
    await createProject(agent, { client: ravi.id, title: 'Website', status: 'active' });
    await createProject(agent, { client: ravi.id, title: 'Mobile app', status: 'lead' });
    await createProject(agent, { client: meera.id, title: 'Website refresh', status: 'active' });

    const titles = async (query) =>
      (await agent.get('/api/projects').query({ ...query, sort: 'title' }).expect(200)).body.data.map((p) => p.title);

    assert.deepEqual(await titles({ status: 'active' }), ['Website', 'Website refresh']);
    assert.deepEqual(await titles({ client: ravi.id }), ['Mobile app', 'Website']);
    assert.deepEqual(await titles({ search: 'website', client: meera.id }), ['Website refresh']);
    assert.deepEqual(await titles({ status: '' }), ['Mobile app', 'Website', 'Website refresh'], 'blank filter = no filter');
  });

  it('rejects an unknown status filter', async () => {
    const { agent } = await registerUser(app);
    await agent.get('/api/projects').query({ status: 'paused' }).expect(400);
  });
});

describe('Updating projects', () => {
  it('updates fields and clears a date with null', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { dueDate: '2026-12-31' });

    const res = await agent
      .patch(`/api/projects/${project.id}`)
      .send({ status: 'completed', title: 'Website (phase 1)', dueDate: null })
      .expect(200);
    assert.equal(res.body.data.status, 'completed');
    assert.equal(res.body.data.title, 'Website (phase 1)');
    assert.equal(res.body.data.dueDate, null);
    assert.equal(res.body.data.client.name, 'Acme Corp contact', 'client still populated');
  });

  it("moves the project's follow-ups when it changes client", async () => {
    const { agent } = await registerUser(app);
    const first = await createClient(agent, { name: 'First' });
    const second = await createClient(agent, { name: 'Second' });
    const project = await createProject(agent, { client: first.id });
    await agent
      .post('/api/follow-ups')
      .send({ client: first.id, project: project.id, dueDate: '2026-12-10', note: 'Check in' })
      .expect(201);

    await agent.patch(`/api/projects/${project.id}`).send({ client: second.id }).expect(200);

    const res = await agent.get('/api/follow-ups').query({ project: project.id }).expect(200);
    assert.equal(res.body.data[0].client.id, second.id);
  });
});

describe('Payments', () => {
  it('records payments and keeps the balance in sync', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { budget: 100_000 });

    const first = await agent
      .post(`/api/projects/${project.id}/payments`)
      .send({ amount: 40_000, paidOn: '2026-12-01', note: 'Advance' })
      .expect(201);
    assert.equal(first.body.data.amountPaid, 40_000);
    assert.equal(first.body.data.balanceDue, 60_000);
    assert.equal(first.body.data.payments[0].note, 'Advance');
    assert.ok(first.body.data.payments[0].id);

    const second = await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 60_000 }).expect(201);
    assert.equal(second.body.data.balanceDue, 0);
  });

  it('refuses a payment above the remaining balance', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { budget: 100_000 });
    await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 80_000 }).expect(201);
    const res = await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 30_000 }).expect(400);
    assert.deepEqual(fieldsOf(res), ['amount']);
  });

  it('refuses to lower the budget below the amount already paid', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { budget: 100_000 });
    await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 50_000 }).expect(201);

    const res = await agent.patch(`/api/projects/${project.id}`).send({ budget: 40_000 }).expect(400);
    assert.deepEqual(fieldsOf(res), ['budget']);
    await agent.patch(`/api/projects/${project.id}`).send({ budget: 50_000 }).expect(200);
  });

  it('deletes a single payment', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { budget: 100_000 });
    const withPayment = await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 25_000 }).expect(201);
    const paymentId = withPayment.body.data.payments[0].id;

    const res = await agent.delete(`/api/projects/${project.id}/payments/${paymentId}`).expect(200);
    assert.equal(res.body.data.amountPaid, 0);
    await agent.delete(`/api/projects/${project.id}/payments/${paymentId}`).expect(404);
  });

  it("defaults the payment date to today's date", async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent, { budget: 100_000 });
    const res = await agent.post(`/api/projects/${project.id}/payments`).send({ amount: 1_000 }).expect(201);
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(res.body.data.payments[0].paidOn, `${today}T00:00:00.000Z`);
  });
});

describe('Deleting projects', () => {
  it('deletes the project and its follow-ups', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent);
    await agent
      .post('/api/follow-ups')
      .send({ client: project.client.id, project: project.id, dueDate: '2026-12-10', note: 'Invoice' })
      .expect(201);

    await agent.delete(`/api/projects/${project.id}`).expect(204);
    await agent.get(`/api/projects/${project.id}`).expect(404);
    const followUps = await agent.get('/api/follow-ups').expect(200);
    assert.equal(followUps.body.meta.total, 0);
  });
});
