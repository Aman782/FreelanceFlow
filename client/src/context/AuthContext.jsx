import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints.js';
import { setUnauthorizedHandler } from '../api/http.js';

/**
 * Who is logged in, available to every component through useAuth().
 *
 * status:
 *   'loading'       checking the session on first load (GET /api/auth/me)
 *   'authenticated' user is set
 *   'anonymous'     not logged in (or the session expired)
 *   'error'         the API couldn't be reached; `retry()` tries again
 *
 * The session itself is the HTTP-only cookie, which JavaScript can't read.
 * That's why we ask the server who we are rather than storing anything in
 * localStorage.
 */
export const AuthContext = createContext(null);

const ANONYMOUS = { status: 'anonymous', user: null, error: null, sessionExpired: false };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, error: null, sessionExpired: false });

  const checkSession = useCallback(async (signal) => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const response = await authApi.me(signal);
      setState({ status: 'authenticated', user: response.data, error: null, sessionExpired: false });
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (error.status === 401) setState(ANONYMOUS);
      else setState({ status: 'error', user: null, error, sessionExpired: false });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkSession(controller.signal);
    return () => controller.abort();
  }, [checkSession]);

  // Any private request answered with 401 → the session ended (expired cookie, deleted account…).
  useEffect(() => {
    setUnauthorizedHandler(() => setState({ ...ANONYMOUS, sessionExpired: true }));
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await authApi.login(credentials);
    setState({ status: 'authenticated', user: response.data, error: null, sessionExpired: false });
    return response.data;
  }, []);

  const register = useCallback(async (details) => {
    const response = await authApi.register(details);
    setState({ status: 'authenticated', user: response.data, error: null, sessionExpired: false });
    return response.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setState(ANONYMOUS);
    }
  }, []);

  const retry = useCallback(() => checkSession(), [checkSession]);

  const value = useMemo(
    () => ({ ...state, login, register, logout, retry }),
    [state, login, register, logout, retry],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = use(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
