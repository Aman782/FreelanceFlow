import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

/**
 * Password hashing with bcrypt.
 *
 * bcrypt is deliberately slow and salts every hash, so a leaked database can't
 * be reversed with lookup tables. `rounds` (the cost factor) comes from config:
 * 12 in production, 4 in tests to keep them fast.
 *
 * bcryptjs is a pure-JavaScript implementation, so there's no native build step
 * to break on Windows or on Render.
 */
export function hashPassword(plainText, rounds) {
  return bcrypt.hash(plainText, rounds);
}

export function verifyPassword(plainText, hash) {
  return bcrypt.compare(plainText, hash);
}

let dummyHashPromise;

/**
 * A real hash of a random value. When someone logs in with an unknown email we
 * still run one bcrypt comparison against this, so the response takes as long
 * as a wrong password would. That way timing doesn't reveal which emails exist.
 */
export function getDummyHash(rounds) {
  dummyHashPromise ??= bcrypt.hash(randomBytes(16).toString('hex'), rounds);
  return dummyHashPromise;
}
