/**
 * Environment configuration.
 *
 * loadConfig() reads raw environment variables, validates them and returns one
 * frozen, typed config object. The rest of the app receives that object (via
 * app.locals.config) and never touches process.env directly.
 *
 * Why this design:
 *  - Fail fast: a missing or malformed variable stops the server at startup
 *    with a clear message, instead of failing later on some user's request.
 *  - All problems at once: every invalid variable is reported in one error,
 *    so you fix your .env in one pass.
 *  - Testable: it's a pure function of its input, so tests pass a plain object.
 *  - Safe: error messages name the variable but never print its value,
 *    so secrets can't leak into logs.
 */

const NODE_ENVS = ['development', 'test', 'production'];
const UNIT_SECONDS = { s: 1, m: 60, h: 60 * 60, d: 24 * 60 * 60 };
const MIN_JWT_SECRET_LENGTH = 32;

export class ConfigError extends Error {
  constructor(problems) {
    super(`Invalid environment configuration:\n  - ${problems.join('\n  - ')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

/**
 * Converts a duration like "15m", "12h" or "7d" to seconds.
 * Returns null if the format is invalid.
 */
export function durationToSeconds(text) {
  const match = /^(\d+)([smhd])$/.exec(text);
  if (!match) return null;
  const amount = Number(match[1]);
  if (amount <= 0) return null;
  return amount * UNIT_SECONDS[match[2]];
}

/** Returns the trimmed value, or undefined when the variable is missing or blank. */
function read(source, name) {
  const value = source[name];
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed === '' ? undefined : trimmed;
}

/** Reads an optional whole number within [min, max], recording a problem if invalid. */
function readInt(source, name, { fallback, min, max }, problems) {
  const raw = read(source, name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    problems.push(`${name} must be a whole number between ${min} and ${max}`);
    return fallback;
  }
  return value;
}

export function loadConfig(source = process.env) {
  const problems = [];

  const nodeEnv = read(source, 'NODE_ENV') ?? 'development';
  if (!NODE_ENVS.includes(nodeEnv)) {
    problems.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}`);
  }
  const isProduction = nodeEnv === 'production';

  const rawPort = read(source, 'PORT') ?? '5000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    problems.push('PORT must be a whole number between 1 and 65535');
  }

  const mongoUri = read(source, 'MONGODB_URI');
  if (!mongoUri) {
    problems.push('MONGODB_URI is required');
  } else if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
    problems.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  const jwtSecret = read(source, 'JWT_SECRET');
  if (!jwtSecret) {
    problems.push('JWT_SECRET is required');
  } else if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    problems.push(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`);
  }

  const jwtExpiresIn = read(source, 'JWT_EXPIRES_IN') ?? '7d';
  const jwtTtlSeconds = durationToSeconds(jwtExpiresIn);
  if (jwtTtlSeconds === null) {
    problems.push('JWT_EXPIRES_IN must be a positive number followed by s, m, h or d (e.g. 15m, 12h, 7d)');
  }

  const bcryptRounds = readInt(source, 'BCRYPT_ROUNDS', { fallback: 12, min: 4, max: 15 }, problems);
  const authRateLimitMax = readInt(source, 'AUTH_RATE_LIMIT_MAX', { fallback: 20, min: 1, max: 10_000 }, problems);
  const trustProxyHops = readInt(source, 'TRUST_PROXY_HOPS', { fallback: isProduction ? 1 : 0, min: 0, max: 5 }, problems);

  if (problems.length > 0) {
    throw new ConfigError(problems);
  }

  return Object.freeze({
    nodeEnv,
    isProduction,
    isTest: nodeEnv === 'test',
    port,
    mongoUri,
    jwtSecret,
    // One number drives both the JWT expiry and the cookie lifetime,
    // so the two can never drift apart.
    jwtTtlSeconds,
    bcryptRounds,
    authRateLimitMax,
    trustProxyHops,
  });
}
