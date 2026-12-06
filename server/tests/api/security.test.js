import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp, registerUser, startTestDatabase, stopTestDatabase } from '../helpers.js';

const app = createTestApp();
before(startTestDatabase);
after(stopTestDatabase);

describe('Request hardening', () => {
  it('requires a session for every private route', async () => {
    for (const url of ['/api/clients', '/api/projects', '/api/follow-ups', '/api/dashboard/summary']) {
      const res = await request(app).get(url).expect(401);
      assert.equal(res.body.error.code, 'UNAUTHORIZED', url);
    }
  });

  it('rejects non-JSON bodies with 415 (blocks HTML-form CSRF)', async () => {
    const { agent } = await registerUser(app);
    const res = await agent.post('/api/clients').type('form').send('name=Acme').expect(415);
    assert.equal(res.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');
  });

  it('answers malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
    assert.equal(res.body.error.code, 'INVALID_JSON');
  });

  it('sends security headers', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});

describe('Rate limiting', () => {
  it('blocks repeated login attempts from one IP', async () => {
    const limitedApp = createTestApp({ AUTH_RATE_LIMIT_MAX: '3' });
    const attempt = () => request(limitedApp).post('/api/auth/login').send({ email: 'x@example.com', password: 'wrong-pass' });

    for (let i = 0; i < 3; i += 1) assert.equal((await attempt()).status, 401);
    const blocked = await attempt();
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  });
});

describe('Production cookie', () => {
  it('is marked Secure when NODE_ENV=production', async () => {
    const productionApp = createTestApp({ NODE_ENV: 'production' });
    const res = await request(productionApp)
      .post('/api/auth/register')
      .send({ name: 'Prod User', email: 'prod@example.com', password: 'password123' })
      .expect(201);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('ff_token='));
    assert.match(cookie, /Secure/);
    assert.match(cookie, /HttpOnly/i);
  });
});
