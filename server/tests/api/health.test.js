import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

describe('GET /api/health', () => {
  it('reports ok when the database is connected', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.match(res.headers['content-type'], /application\/json/);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database, 'connected');
    assert.equal(typeof res.body.data.uptimeSeconds, 'number');
    assert.ok(!Number.isNaN(Date.parse(res.body.data.timestamp)));
  });
});

describe('Unknown API routes', () => {
  it('return a JSON 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist').expect(404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
    assert.match(res.body.error.message, /GET \/api\/does-not-exist/);
  });
});
