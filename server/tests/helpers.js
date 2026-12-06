import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import '../src/models/index.js'; // register every model before indexes are built

/** A valid config for tests. Override individual variables as needed. */
export function testConfig(overrides = {}) {
  return loadConfig({
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/unused', // tests use the in-memory server instead
    JWT_SECRET: 'test-secret-that-is-definitely-longer-than-32-chars',
    JWT_EXPIRES_IN: '1h',
    BCRYPT_ROUNDS: '4', // minimum cost: keeps the suite fast
    AUTH_RATE_LIMIT_MAX: '1000', // effectively off, except in the rate-limit test
    ...overrides,
  });
}

export function createTestApp(overrides) {
  return createApp(testConfig(overrides));
}

let mongod;

/**
 * Starts a throwaway MongoDB in memory (downloaded once, then cached) and
 * builds all indexes, so unique constraints behave exactly as in production.
 */
export async function startTestDatabase() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function stopTestDatabase() {
  await mongoose.disconnect();
  await mongod?.stop();
}

let userCounter = 0;

/**
 * Registers a fresh user and returns a supertest agent that keeps the login
 * cookie, so later requests through `agent` are authenticated as that user.
 */
export async function registerUser(app, overrides = {}) {
  userCounter += 1;
  const credentials = {
    name: `Test User ${userCounter}`,
    email: `user${userCounter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(credentials).expect(201);
  return { agent, user: res.body.data, credentials };
}

/** Creates a client through the API and returns it. */
export async function createClient(agent, overrides = {}) {
  const res = await agent
    .post('/api/clients')
    .send({ name: 'Acme Corp contact', company: 'Acme Corp', email: 'hello@acme.test', ...overrides })
    .expect(201);
  return res.body.data;
}

/** Creates a project (and a client, unless one is given) through the API. */
export async function createProject(agent, overrides = {}) {
  const clientId = overrides.client ?? (await createClient(agent)).id;
  const res = await agent
    .post('/api/projects')
    .send({ title: 'Website redesign', budget: 5_000_000, status: 'active', ...overrides, client: clientId })
    .expect(201);
  return res.body.data;
}
