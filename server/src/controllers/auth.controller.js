import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { clearAuthCookie, issueAuthCookie } from '../utils/authCookie.js';
import { getDummyHash, hashPassword, verifyPassword } from '../utils/password.js';

const EMAIL_TAKEN = 'An account with this email already exists';

/** POST /api/auth/register: create an account and log it in. */
export async function register(req, res) {
  const { config } = req.app.locals;
  const { name, email, password, currency } = req.valid.body;

  // Friendly early check; the unique index still catches a simultaneous duplicate.
  if (await User.exists({ email })) {
    throw ApiError.conflict('EMAIL_TAKEN', EMAIL_TAKEN, [{ field: 'email', message: EMAIL_TAKEN }]);
  }

  const passwordHash = await hashPassword(password, config.bcryptRounds);
  const user = await User.create({ name, email, passwordHash, currency });

  issueAuthCookie(res, user.id, config);
  res.status(201).json({ data: user });
}

/**
 * POST /api/auth/login
 * Wrong email and wrong password get the same response, and take the same
 * time, so the endpoint can't be used to discover which emails have accounts.
 */
export async function login(req, res) {
  const { config } = req.app.locals;
  const { email, password } = req.valid.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  let passwordMatches = false;
  if (user) {
    passwordMatches = await verifyPassword(password, user.passwordHash);
  } else {
    await verifyPassword(password, await getDummyHash(config.bcryptRounds));
  }

  if (!user || !passwordMatches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  issueAuthCookie(res, user.id, config);
  res.json({ data: user }); // toJSON strips passwordHash
}

/** POST /api/auth/logout: always succeeds, even if already logged out. */
export function logout(req, res) {
  clearAuthCookie(res, req.app.locals.config);
  res.status(204).end();
}

/** GET /api/auth/me: the current user; the frontend calls this on page load to restore the session. */
export function me(req, res) {
  res.json({ data: req.user });
}
