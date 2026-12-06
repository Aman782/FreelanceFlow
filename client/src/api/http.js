/**
 * The single place the frontend talks to the API.
 *
 *  - Always calls the relative path /api/... (same origin; see vite.config.js).
 *  - Sends/receives JSON; the browser attaches the HTTP-only auth cookie itself.
 *  - Turns API error bodies into ApiError, with per-field messages for forms.
 *  - Free-tier wake-up: Render puts the API to sleep after 15 idle minutes and
 *    the first request then takes up to a minute. GET requests that fail with
 *    502/503/504 (or no response) are retried with back-off, and the
 *    "waking up" banner is shown for anything slower than 3 s.
 *    Non-GET requests are never retried automatically, so nothing gets created twice.
 *  - A 401 on a private endpoint means the session ended: the registered
 *    handler (AuthContext) logs the user out locally.
 */

export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** { field: message } for showing errors next to form inputs. */
  get fieldErrors() {
    return Object.fromEntries(this.details.map((detail) => [detail.field, detail.message]));
  }
}

const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAYS_MS = [2000, 3000, 5000, 8000, 10000, 10000, 10000, 10000]; // ≈ 1 minute in total
const SLOW_REQUEST_MS = 3000;

// ----- "server waking up" state, observed by useServerWaking() -----
const wakingListeners = new Set();
let wakingRequests = 0;

function changeWaking(delta) {
  wakingRequests += delta;
  wakingListeners.forEach((listener) => listener());
}

export function subscribeToServerWaking(listener) {
  wakingListeners.add(listener);
  return () => wakingListeners.delete(listener);
}

export function isServerWaking() {
  return wakingRequests > 0;
}

// ----- session-expired hook, set by AuthContext -----
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// ----- helpers -----
function buildUrl(path, query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const queryString = params.toString();
  return `/api${path}${queryString ? `?${queryString}` : ''}`;
}

async function readJson(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) return undefined;
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Request aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

/**
 * request('/clients', { query: { page: 2 } }) → { data, meta } (or undefined for 204 responses).
 * Throws ApiError for API errors; AbortError if `signal` is aborted.
 */
export async function request(path, { method = 'GET', body, query, signal } = {}) {
  const url = buildUrl(path, query);
  const canRetry = method === 'GET';
  let attempt = 0;
  let showingWaking = false;
  const showWaking = () => {
    if (!showingWaking) {
      showingWaking = true;
      changeWaking(1);
    }
  };
  const slowTimer = setTimeout(showWaking, SLOW_REQUEST_MS);

  try {
    for (;;) {
      let response = null;
      try {
        response = await fetch(url, {
          method,
          signal,
          credentials: 'same-origin',
          headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (error) {
        if (error.name === 'AbortError') throw error;
        // Network failure: response stays null.
      }

      const json = response ? await readJson(response) : undefined;
      const serverUnavailable =
        !response || RETRYABLE_STATUSES.has(response.status) || (json === undefined && response.status !== 204);

      if (serverUnavailable && canRetry && attempt < RETRY_DELAYS_MS.length) {
        showWaking();
        await sleep(RETRY_DELAYS_MS[attempt], signal);
        attempt += 1;
        continue;
      }

      if (serverUnavailable) {
        throw new ApiError(response?.status ?? 0, 'SERVER_UNAVAILABLE', 'The server is not responding. Please try again in a moment.');
      }

      if (!response.ok) {
        const error = new ApiError(
          response.status,
          json.error?.code ?? 'UNKNOWN_ERROR',
          json.error?.message ?? 'Something went wrong',
          json.error?.details ?? [],
        );
        // /auth/* handles its own 401s (wrong password, not logged in yet).
        if (response.status === 401 && !path.startsWith('/auth/')) unauthorizedHandler?.();
        throw error;
      }

      return json;
    }
  } finally {
    clearTimeout(slowTimer);
    if (showingWaking) changeWaking(-1);
  }
}
