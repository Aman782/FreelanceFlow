import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createProject, createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

describe('Follow-ups', () => {
  it('creates a follow-up linked to a client and project', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent);

    const res = await agent
      .post('/api/follow-ups')
      .send({ client: project.client.id, project: project.id, dueDate: '2026-12-10', note: 'Send invoice' })
      .expect(201);

    const followUp = res.body.data;
    assert.equal(followUp.status, 'pending');
    assert.equal(followUp.dueDate, '2026-12-10T00:00:00.000Z');
    assert.equal(followUp.completedAt, null);
    assert.equal(followUp.client.id, project.client.id);
    assert.equal(followUp.project.title, project.title);
  });

  it('returns field errors for missing data', async () => {
    const { agent } = await registerUser(app);
    const res = await agent.post('/api/follow-ups').send({}).expect(400);
    const fields = res.body.error.details.map((detail) => detail.field).sort();
    assert.deepEqual(fields, ['client', 'dueDate', 'note']);
  });

  it("rejects a project that belongs to a different client", async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent);
    const otherClient = await createClient(agent, { name: 'Other' });

    const res = await agent
      .post('/api/follow-ups')
      .send({ client: otherClient.id, project: project.id, dueDate: '2026-12-10', note: 'Mismatch' })
      .expect(400);
    assert.equal(res.body.error.details[0].field, 'project');
  });

  it('lists overdue, upcoming and done follow-ups relative to the given day', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    const add = (dueDate, extra = {}) =>
      agent.post('/api/follow-ups').send({ client: client.id, dueDate, note: `Due ${dueDate}`, ...extra }).expect(201);

    await add('2026-12-20');
    await add('2026-12-05');
    await add('2026-12-10');
    await add('2026-12-01', { status: 'done' });

    const notes = async (query) =>
      (await agent.get('/api/follow-ups').query({ today: '2026-12-10', ...query }).expect(200)).body.data.map((f) => f.note);

    assert.deepEqual(await notes({ range: 'overdue' }), ['Due 2026-12-05']);
    assert.deepEqual(await notes({ range: 'upcoming' }), ['Due 2026-12-10', 'Due 2026-12-20'], 'today counts as upcoming');
    assert.deepEqual(await notes({ status: 'done' }), ['Due 2026-12-01']);
    assert.equal((await notes({})).length, 4);
  });

  it('marks a follow-up done and reopens it', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    const created = await agent
      .post('/api/follow-ups')
      .send({ client: client.id, dueDate: '2026-12-10', note: 'Call back' })
      .expect(201);
    const id = created.body.data.id;

    const done = await agent.patch(`/api/follow-ups/${id}`).send({ status: 'done' }).expect(200);
    assert.equal(done.body.data.status, 'done');
    assert.ok(done.body.data.completedAt);

    const reopened = await agent.patch(`/api/follow-ups/${id}`).send({ status: 'pending' }).expect(200);
    assert.equal(reopened.body.data.completedAt, null);
  });

  it('filters by client and deletes', async () => {
    const { agent } = await registerUser(app);
    const ravi = await createClient(agent, { name: 'Ravi' });
    const meera = await createClient(agent, { name: 'Meera' });
    const created = await agent.post('/api/follow-ups').send({ client: ravi.id, dueDate: '2026-12-10', note: 'Ravi' }).expect(201);
    await agent.post('/api/follow-ups').send({ client: meera.id, dueDate: '2026-12-10', note: 'Meera' }).expect(201);

    const forRavi = await agent.get('/api/follow-ups').query({ client: ravi.id }).expect(200);
    assert.deepEqual(forRavi.body.data.map((f) => f.note), ['Ravi']);

    await agent.delete(`/api/follow-ups/${created.body.data.id}`).expect(204);
    const after = await agent.get('/api/follow-ups').query({ client: ravi.id }).expect(200);
    assert.equal(after.body.meta.total, 0);
  });
});
