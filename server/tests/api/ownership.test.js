import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createProject, createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

/**
 * The most important security property of the app: a user can never read,
 * change or delete another user's data, and can't even confirm it exists.
 */
const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

async function aliceWithData() {
  const alice = await registerUser(app);
  const client = await createClient(alice.agent, { name: 'Alice client' });
  const project = await createProject(alice.agent, { client: client.id, budget: 100_000 });
  const payment = await alice.agent.post(`/api/projects/${project.id}/payments`).send({ amount: 1_000 }).expect(201);
  const followUp = await alice.agent
    .post('/api/follow-ups')
    .send({ client: client.id, project: project.id, dueDate: '2026-12-10', note: 'Alice note' })
    .expect(201);
  return { alice, client, project, paymentId: payment.body.data.payments[0].id, followUp: followUp.body.data };
}

describe('Data isolation between users', () => {
  it("answers 404 to every attempt to touch another user's records", async () => {
    const { alice, client, project, paymentId, followUp } = await aliceWithData();
    const bob = await registerUser(app);

    const attempts = [
      ['get', `/api/clients/${client.id}`],
      ['patch', `/api/clients/${client.id}`, { name: 'Hacked' }],
      ['delete', `/api/clients/${client.id}`],
      ['get', `/api/projects/${project.id}`],
      ['patch', `/api/projects/${project.id}`, { title: 'Hacked' }],
      ['delete', `/api/projects/${project.id}`],
      ['post', `/api/projects/${project.id}/payments`, { amount: 100 }],
      ['delete', `/api/projects/${project.id}/payments/${paymentId}`],
      ['patch', `/api/follow-ups/${followUp.id}`, { note: 'Hacked' }],
      ['delete', `/api/follow-ups/${followUp.id}`],
    ];

    for (const [method, url, body] of attempts) {
      const pending = bob.agent[method](url);
      const res = await (body ? pending.send(body) : pending);
      assert.equal(res.status, 404, `${method.toUpperCase()} ${url} should be 404 for another user`);
    }

    // Alice's data is untouched.
    const check = await alice.agent.get(`/api/projects/${project.id}`).expect(200);
    assert.equal(check.body.data.title, project.title);
    assert.equal(check.body.data.amountPaid, 1_000);
  });

  it("excludes another user's records from lists, search and the dashboard", async () => {
    await aliceWithData();
    const bob = await registerUser(app);

    for (const url of ['/api/clients', '/api/projects', '/api/follow-ups']) {
      const res = await bob.agent.get(url).expect(200);
      assert.equal(res.body.meta.total, 0, `${url} should be empty for Bob`);
    }
    const search = await bob.agent.get('/api/clients').query({ search: 'Alice' }).expect(200);
    assert.equal(search.body.data.length, 0);

    const { data } = (await bob.agent.get('/api/dashboard/summary').expect(200)).body;
    assert.equal(data.clientCount, 0);
    assert.equal(data.totalBudget, 0);
  });

  it("can't attach records to another user's client or project", async () => {
    const { client, project } = await aliceWithData();
    const bob = await registerUser(app);
    const bobsClient = await createClient(bob.agent);

    await bob.agent.post('/api/projects').send({ client: client.id, title: 'Steal' }).expect(400);
    await bob.agent.post('/api/follow-ups').send({ client: client.id, dueDate: '2026-12-10', note: 'x' }).expect(400);
    await bob.agent
      .post('/api/follow-ups')
      .send({ client: bobsClient.id, project: project.id, dueDate: '2026-12-10', note: 'x' })
      .expect(400);
  });

  it('ignores an owner field sent in the request body', async () => {
    const { alice } = await aliceWithData();
    const bob = await registerUser(app);

    const res = await bob.agent.post('/api/clients').send({ name: 'Planted', owner: alice.user.id }).expect(201);
    await alice.agent.get(`/api/clients/${res.body.data.id}`).expect(404);
    await bob.agent.get(`/api/clients/${res.body.data.id}`).expect(200);
  });
});
