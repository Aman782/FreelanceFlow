import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

/** A fake auth state, so components can be tested without a server. */
export function fakeAuth(overrides = {}) {
  return {
    status: 'authenticated',
    user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', currency: 'INR' },
    error: null,
    sessionExpired: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    retry: vi.fn(),
    ...overrides,
  };
}

/**
 * Renders `routes` (an array of <Route> elements) inside the same providers the
 * real app uses, starting at `path`.
 */
export function renderWithProviders(routes, { path = '/', auth = fakeAuth() } = {}) {
  return render(
    <AuthContext value={auth}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{routes}</Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthContext>,
  );
}

export { Route };
