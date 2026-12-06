import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { User } from '../../src/models/index.js';
import { createTestApp, registerUser, startTestDatabase, stopTestDatabase, testConfig } from '../helpers.js';

const app = createTestApp();
const { jwtSecret } = testConfig();
before(startTestDatabase);
after(stopTestDatabase);

const authCookie = (res) => res.headers['set-cookie']?.find((cookie) => cookie.startsWith('ff_token='));
const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('POST /api/auth/register', () => {
  it('creates the account, logs in, and never returns the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha Rao', email: 'Asha@Example.com', password: 'password123' })
      .expect(201);

    const user = res.body.data;
    assert.ok(user.id);
    assert.equal(user.name, 'Asha Rao');
    assert.equal(user.email, 'asha@example.com');
    assert.equal(user.currency, 'INR');
    assert.equal(user.passwordHash, undefined);
    assert.equal(user._id, undefined);

    const cookie = authCookie(res);
    assert.ok(cookie, 'sets the auth cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\//);
    assert.doesNotMatch(cookie, /Secure/i, 'Secure is only added in production');
  });

  it('stores a bcrypt hash, never the password itself', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Hash Check', email: 'hash@example.com', password: 'password123' })
      .expect(201);
    const stored = await User.findOne({ email: 'hash@example.com' }).select('+passwordHash');
    assert.match(stored.passwordHash, /^\$2[aby]\$04\$/); // bcrypt, cost 4 in tests
  });

  it('accepts a supported currency', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dollar User', email: 'usd@example.com', password: 'password123', currency: 'USD' })
      .expect(201);
    assert.equal(res.body.data.currency, 'USD');
  });

  it('rejects a duplicate email regardless of letter case', async () => {
    await registerUser(app, { email: 'taken@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Someone Else', email: 'TAKEN@example.com', password: 'password123' })
      .expect(409);
    assert.equal(res.body.error.code, 'EMAIL_TAKEN');
    assert.equal(res.body.error.details[0].field, 'email');
  });

  it('returns a message per invalid field', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'short' }).expect(400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    const fields = res.body.error.details.map((detail) => detail.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { credentials } = await registerUser(app);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email.toUpperCase(), password: credentials.password })
      .expect(200);
    assert.equal(res.body.data.email, credentials.email);
    assert.equal(res.body.data.passwordHash, undefined);
    assert.ok(authCookie(res));
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const { credentials } = await registerUser(app);
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever123' })
      .expect(401);

    assert.equal(wrongPassword.body.error.code, 'INVALID_CREDENTIALS');
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
    assert.equal(authCookie(wrongPassword), undefined);
  });
});

describe('Sessions', () => {
  it('GET /me returns the logged-in user', async () => {
    const { agent, user } = await registerUser(app);
    const res = await agent.get('/api/auth/me').expect(200);
    assert.equal(res.body.data.id, user.id);
  });

  it('GET /me returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me').expect(401);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  });

  it('logout clears the cookie and ends the session', async () => {
    const { agent } = await registerUser(app);
    const res = await agent.post('/api/auth/logout').expect(204);
    assert.match(authCookie(res), /Expires=Thu, 01 Jan 1970/);
    await agent.get('/api/auth/me').expect(401);
  });

  it('rejects a tampered token and clears it', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'ff_token=not-a-real-token').expect(401);
    assert.match(authCookie(res), /Expires=Thu, 01 Jan 1970/);
  });

  it('rejects a token signed with a different secret', async () => {
    const { user } = await registerUser(app);
    const forged = jwt.sign({ sub: user.id }, 'some-other-secret-that-is-long-enough!!', { expiresIn: 60 });
    await request(app).get('/api/auth/me').set('Cookie', `ff_token=${forged}`).expect(401);
  });

  it('rejects an unsigned "alg: none" token', async () => {
    const { user } = await registerUser(app);
    const unsigned = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({ sub: user.id })}.`;
    await request(app).get('/api/auth/me').set('Cookie', `ff_token=${unsigned}`).expect(401);
  });

  it('rejects an expired token', async () => {
    const { user } = await registerUser(app);
    const expired = jwt.sign({ sub: user.id, exp: Math.floor(Date.now() / 1000) - 10 }, jwtSecret);
    const res = await request(app).get('/api/auth/me').set('Cookie', `ff_token=${expired}`).expect(401);
    assert.match(res.body.error.message, /expired/i);
  });

  it('rejects a valid token once the account is deleted', async () => {
    const { agent, user } = await registerUser(app);
    await User.deleteOne({ _id: user.id });
    await agent.get('/api/auth/me').expect(401);
  });
});
