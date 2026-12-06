import jwt from 'jsonwebtoken';

/**
 * Login sessions: a signed JWT stored in an HTTP-only cookie.
 *
 *  - httpOnly: page JavaScript can't read the cookie, so an XSS bug can't steal it.
 *  - secure (production): the cookie is only sent over HTTPS.
 *  - sameSite 'lax': browsers don't attach it to cross-site POST/PATCH/DELETE
 *    requests, which blocks CSRF. This works because the frontend and API share
 *    one origin (see docs/ARCHITECTURE.md).
 *  - The JWT carries only the user id (`sub`); everything else is loaded fresh
 *    from the database on each request.
 */
export const AUTH_COOKIE = 'ff_token';

function baseCookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  };
}

export function issueAuthCookie(res, userId, config) {
  const token = jwt.sign({ sub: String(userId) }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtTtlSeconds,
  });
  res.cookie(AUTH_COOKIE, token, {
    ...baseCookieOptions(config),
    maxAge: config.jwtTtlSeconds * 1000,
  });
}

/** Must use the same options as when the cookie was set, or browsers keep it. */
export function clearAuthCookie(res, config) {
  res.clearCookie(AUTH_COOKIE, baseCookieOptions(config));
}

/** Returns the token payload, or throws if the token is invalid or expired. */
export function verifyAuthToken(token, config) {
  // Pinning the algorithm prevents "alg: none" and algorithm-confusion attacks.
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}
