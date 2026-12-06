import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createProject, createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

describe('GET /api/dashboard/summary', () => {
  it('returns zeros for a new account', async () => {
    const { agent } = await registerUser(app);
    const { data } = (await agent.get('/api/dashboard/summary').expect(200)).body;

    assert.equal(data.clientCount, 0);
    assert.equal(data.projectCount, 0);
    assert.equal(data.activeProjectCount, 0);
    assert.equal(data.totalBudget, 0);
    assert.equal(data.pendingPayments, 0);
    assert.deepEqual(data.projectsByStatus, { lead: 0, active: 0, on_hold: 0, completed: 0, cancelled: 0 });
    assert.deepEqual(data.followUps, { overdueCount: 0, dueThisWeekCount: 0, agenda: [] });
    assert.deepEqual(data.recentProjects, []);
  });

  it('totals committed projects only and summarises follow-ups', async () => {
    const { agent } = await registerUser(app);
    const client = await createClient(agent);
    const project = (overrides) => createProject(agent, { client: client.id, ...overrides });
    const pay = (p, amount) => agent.post(`/api/projects/${p.id}/payments`).send({ amount }).expect(201);

    const active = await project({ title: 'Active', status: 'active', budget: 100_000 });
    const completed = await project({ title: 'Completed', status: 'completed', budget: 50_000 });
    await project({ title: 'On hold', status: 'on_hold', budget: 20_000 });
    await project({ title: 'Lead', status: 'lead', budget: 999_999 }); // not agreed yet → excluded
    const cancelled = await project({ title: 'Cancelled', status: 'cancelled', budget: 77_777 }); // excluded
    await pay(active, 30_000);
    await pay(completed, 50_000);
    await pay(cancelled, 1_000);

    const followUp = (dueDate, extra = {}) =>
      agent.post('/api/follow-ups').send({ client: client.id, dueDate, note: dueDate, ...extra }).expect(201);
    await followUp('2026-12-08'); // overdue
    await followUp('2026-12-10'); // today
    await followUp('2026-12-16'); // within 7 days
    await followUp('2026-12-17'); // 7 days away → outside the window
    await followUp('2026-12-09', { status: 'done' }); // done → never on the agenda

    const { data } = (await agent.get('/api/dashboard/summary').query({ today: '2026-12-10' }).expect(200)).body;

    assert.equal(data.clientCount, 1);
    assert.equal(data.projectCount, 5);
    assert.equal(data.activeProjectCount, 1);
    assert.deepEqual(data.projectsByStatus, { lead: 1, active: 1, on_hold: 1, completed: 1, cancelled: 1 });
    assert.equal(data.totalBudget, 170_000);
    assert.equal(data.totalReceived, 80_000);
    assert.equal(data.pendingPayments, 90_000);

    assert.equal(data.followUps.overdueCount, 1);
    assert.equal(data.followUps.dueThisWeekCount, 2);
    assert.deepEqual(data.followUps.agenda.map((f) => f.note), ['2026-12-08', '2026-12-10', '2026-12-16']);
    assert.equal(data.followUps.agenda[0].client.id, client.id);

    const recentTitles = data.recentProjects.map((p) => p.title).sort();
    assert.deepEqual(recentTitles, ['Active', 'On hold'], 'only active and on-hold projects');
  });
});
