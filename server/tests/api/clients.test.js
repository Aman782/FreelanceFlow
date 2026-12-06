import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createProject, createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

describe('Client CRUD', () => {
  it('creates a client with normalised fields', async () => {
    const { agent } = await registerUser(app);
    const res = await agent
      .post('/api/clients')
      .send({ name: '  Ravi Kumar ', company: 'Kumar Textiles', email: 'RAVI@Kumar.test', phone: '+91 98765 43210' })
      .expect(201);

    const client = res.body.data;
    assert.ok(client.id);
    assert.equal(client.name, 'Ravi Kumar');
    assert.equal(client.email, 'ravi@kumar.test');
    assert.equal(client.notes, '');
    assert.equal(client.projectCount, 0);
    assert.equal(client.owner, undefined);
  });

  it('returns field errors for invalid input', async () => {
    const { agent } = await registerUser(app);
    const res = await agent.post('/api/clients').send({ name: '', email: 'not-an-email' }).expect(400);
    const fields = res.body.error.details.map((detail) => detail.field).sort();
    assert.deepEqual(fields, ['email', 'name']);
  });

  it('reads, updates and deletes a client', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent, { name: 'Meera' });

    const read = await agent.get(`/api/clients/${client.id}`).expect(200);
    assert.equal(read.body.data.name, 'Meera');

    const updated = await agent.patch(`/api/clients/${client.id}`).send({ notes: 'Prefers WhatsApp' }).expect(200);
    assert.equal(updated.body.data.notes, 'Prefers WhatsApp');
    assert.equal(updated.body.data.name, 'Meera', 'fields not sent are unchanged');

    await agent.delete(`/api/clients/${client.id}`).expect(204);
    await agent.get(`/api/clients/${client.id}`).expect(404);
  });

  it('rejects an empty update', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    await agent.patch(`/api/clients/${client.id}`).send({}).expect(400);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const { agent } = await registerUser(app);
    await agent.get('/api/clients/not-an-id').expect(400);
    await agent.get('/api/clients/0123456789abcdef01234567').expect(404);
  });
});

describe('Listing clients', () => {
  it('searches name, company and email, ignoring case', async () => {
    const { agent } = await registerUser(app);
    await createClient(agent, { name: 'Ravi', company: 'Kumar Textiles', email: 'ravi@kumar.test' });
    await createClient(agent, { name: 'Meera', company: 'Bright Labs', email: 'meera@bright.test' });
    await createClient(agent, { name: 'John', company: '', email: 'john@acme.test' });

    const names = async (search) =>
      (await agent.get('/api/clients').query({ search }).expect(200)).body.data.map((client) => client.name);

    assert.deepEqual(await names('kumar'), ['Ravi']);
    assert.deepEqual(await names('BRIGHT'), ['Meera']);
    assert.deepEqual(await names('acme.test'), ['John']);
    assert.deepEqual(await names('('), [], 'regex characters are treated literally');
  });

  it('paginates with metadata', async () => {
    const { agent } = await registerUser(app);
    for (let i = 1; i <= 12; i += 1) await createClient(agent, { name: `Client ${String(i).padStart(2, '0')}` });

    const first = await agent.get('/api/clients').query({ limit: 5, sort: 'name' }).expect(200);
    assert.equal(first.body.data.length, 5);
    assert.deepEqual(first.body.meta, { page: 1, limit: 5, total: 12, totalPages: 3 });
    assert.equal(first.body.data[0].name, 'Client 01');

    const last = await agent.get('/api/clients').query({ limit: 5, page: 3, sort: 'name' }).expect(200);
    assert.deepEqual(last.body.data.map((client) => client.name), ['Client 11', 'Client 12']);
  });

  it('sorts by name in both directions', async () => {
    const { agent } = await registerUser(app);
    for (const name of ['Charlie', 'Alpha', 'Bravo']) await createClient(agent, { name });
    const asc = await agent.get('/api/clients').query({ sort: 'name' }).expect(200);
    const desc = await agent.get('/api/clients').query({ sort: '-name' }).expect(200);
    assert.deepEqual(asc.body.data.map((client) => client.name), ['Alpha', 'Bravo', 'Charlie']);
    assert.deepEqual(desc.body.data.map((client) => client.name), ['Charlie', 'Bravo', 'Alpha']);
  });

  it('includes how many projects each client has', async () => {
    const { agent } = await registerUser(app);
    const busy = await createClient(agent, { name: 'Busy' });
    await createClient(agent, { name: 'Quiet' });
    await createProject(agent, { client: busy.id });
    await createProject(agent, { client: busy.id });

    const res = await agent.get('/api/clients').query({ sort: 'name' }).expect(200);
    const counts = Object.fromEntries(res.body.data.map((client) => [client.name, client.projectCount]));
    assert.deepEqual(counts, { Busy: 2, Quiet: 0 });
  });
});

describe('Deleting clients', () => {
  it('is refused while the client still has projects', async () => {
    const { agent } = await registerUser(app);
    const project = await createProject(agent);
    const res = await agent.delete(`/api/clients/${project.client.id}`).expect(409);
    assert.equal(res.body.error.code, 'CLIENT_HAS_PROJECTS');
  });

  it("also removes the client's follow-ups", async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    await agent.post('/api/follow-ups').send({ client: client.id, dueDate: '2026-12-10', note: 'Send proposal' }).expect(201);

    await agent.delete(`/api/clients/${client.id}`).expect(204);
    const res = await agent.get('/api/follow-ups').expect(200);
    assert.equal(res.body.meta.total, 0);
  });
});
