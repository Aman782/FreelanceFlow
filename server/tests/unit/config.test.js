import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, durationToSeconds, loadConfig } from '../../src/config/env.js';

const VALID = {
  NODE_ENV: 'development',
  PORT: '5000',
  MONGODB_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/freelanceflow',
  JWT_SECRET: 'a'.repeat(32),
  JWT_EXPIRES_IN: '7d',
};

describe('loadConfig', () => {
  it('returns a typed config for valid input', () => {
    const config = loadConfig(VALID);
    assert.equal(config.nodeEnv, 'development');
    assert.equal(config.port, 5000);
    assert.equal(config.isProduction, false);
    assert.equal(config.jwtTtlSeconds, 7 * 24 * 60 * 60);
  });

  it('applies defaults for optional variables', () => {
    const { NODE_ENV, PORT, JWT_EXPIRES_IN, ...required } = VALID;
    const config = loadConfig(required);
    assert.equal(config.nodeEnv, 'development');
    assert.equal(config.port, 5000);
    assert.equal(config.jwtTtlSeconds, 7 * 24 * 60 * 60);
    assert.equal(config.bcryptRounds, 12);
    assert.equal(config.authRateLimitMax, 20);
    assert.equal(config.trustProxyHops, 0);
  });

  it('trusts one proxy hop by default in production', () => {
    assert.equal(loadConfig({ ...VALID, NODE_ENV: 'production' }).trustProxyHops, 1);
    assert.equal(loadConfig({ ...VALID, NODE_ENV: 'production', TRUST_PROXY_HOPS: '2' }).trustProxyHops, 2);
  });

  it('treats blank values as missing', () => {
    assert.throws(() => loadConfig({ ...VALID, JWT_SECRET: '   ' }), /JWT_SECRET is required/);
  });

  it('returns a frozen object so config cannot be changed at runtime', () => {
    assert.ok(Object.isFrozen(loadConfig(VALID)));
  });

  it('flags production', () => {
    assert.equal(loadConfig({ ...VALID, NODE_ENV: 'production' }).isProduction, true);
  });

  it('reports every problem in one error', () => {
    try {
      loadConfig({ NODE_ENV: 'staging', PORT: 'abc', MONGODB_URI: 'http://x', JWT_SECRET: 'short', JWT_EXPIRES_IN: '7 days' });
      assert.fail('expected ConfigError');
    } catch (error) {
      assert.ok(error instanceof ConfigError);
      assert.equal(error.problems.length, 5);
    }
  });

  it('requires MONGODB_URI and JWT_SECRET', () => {
    assert.throws(() => loadConfig({}), (error) => {
      assert.ok(error.problems.includes('MONGODB_URI is required'));
      assert.ok(error.problems.includes('JWT_SECRET is required'));
      return true;
    });
  });

  it('rejects out-of-range or non-numeric ports', () => {
    for (const PORT of ['0', '70000', '50.5', '-1', '5000abc']) {
      assert.throws(() => loadConfig({ ...VALID, PORT }), /PORT/, `PORT=${PORT} should be rejected`);
    }
  });

  it('validates optional numeric settings', () => {
    assert.throws(() => loadConfig({ ...VALID, BCRYPT_ROUNDS: '3' }), /BCRYPT_ROUNDS/);
    assert.throws(() => loadConfig({ ...VALID, BCRYPT_ROUNDS: '20' }), /BCRYPT_ROUNDS/);
    assert.throws(() => loadConfig({ ...VALID, AUTH_RATE_LIMIT_MAX: '0' }), /AUTH_RATE_LIMIT_MAX/);
    assert.throws(() => loadConfig({ ...VALID, TRUST_PROXY_HOPS: 'true' }), /TRUST_PROXY_HOPS/);
    assert.equal(loadConfig({ ...VALID, BCRYPT_ROUNDS: '4' }).bcryptRounds, 4);
  });

  it('never includes secret values in the error message', () => {
    const secret = 'my-leaky-secret';
    assert.throws(() => loadConfig({ ...VALID, JWT_SECRET: secret }), (error) => {
      assert.ok(!error.message.includes(secret));
      return true;
    });
  });
});

describe('durationToSeconds', () => {
  it('converts each unit', () => {
    assert.equal(durationToSeconds('30s'), 30);
    assert.equal(durationToSeconds('15m'), 900);
    assert.equal(durationToSeconds('12h'), 43_200);
    assert.equal(durationToSeconds('7d'), 604_800);
  });

  it('rejects invalid formats and zero', () => {
    for (const value of ['7', '7 days', 'd7', '1w', '0d', '', '-5m']) {
      assert.equal(durationToSeconds(value), null, `"${value}" should be invalid`);
    }
  });
});
