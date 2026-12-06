import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, setUnauthorizedHandler } from './http.js';

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
});

describe('request()', () => {
  it('calls /api with JSON and returns the parsed body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: [{ id: '1' }], meta: { total: 1 } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await request('/clients', { query: { search: 'acme', page: 2, status: '' } });

    expect(result.data).toEqual([{ id: '1' }]);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/clients?search=acme&page=2'); // empty params are dropped
    expect(options.credentials).toBe('same-origin');
  });

  it('sends bodies as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { data: { id: '1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/clients', { method: 'POST', body: { name: 'Acme' } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(options.body).toBe('{"name":"Acme"}');
  });

  it('turns API errors into ApiError with per-field messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          error: { code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields', details: [{ field: 'email', message: 'Enter a valid email address' }] },
        }),
      ),
    );

    const error = await request('/clients', { method: 'POST', body: {} }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.fieldErrors).toEqual({ email: 'Enter a valid email address' });
  });

  it('reports a 401 from a private endpoint as an ended session', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    // A fresh Response per call: a response body can only be read once.
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Please log in' } })));

    await expect(request('/clients')).rejects.toThrow('Please log in');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await expect(request('/auth/login', { method: 'POST', body: {} })).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1); // auth endpoints handle their own 401s
  });

  it('does not retry a failed POST, so nothing is created twice', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    const error = await request('/clients', { method: 'POST', body: { name: 'Acme' } }).catch((caught) => caught);

    expect(error.code).toBe('SERVER_UNAVAILABLE');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
