import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeAuth, renderWithProviders, Route } from '../test/renderWithProviders.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import PublicOnlyRoute from './PublicOnlyRoute.jsx';

const routes = [
  <Route key="private" element={<ProtectedRoute />}>
    <Route path="/clients" element={<p>Private clients page</p>} />
  </Route>,
  <Route key="public" element={<PublicOnlyRoute />}>
    <Route path="/login" element={<p>Login page</p>} />
  </Route>,
  <Route key="dashboard" path="/dashboard" element={<p>Dashboard</p>} />,
];

describe('ProtectedRoute', () => {
  it('shows the page to a logged-in user', () => {
    renderWithProviders(routes, { path: '/clients' });
    expect(screen.getByText('Private clients page')).toBeInTheDocument();
  });

  it('redirects a visitor to the login page', () => {
    renderWithProviders(routes, { path: '/clients', auth: fakeAuth({ status: 'anonymous', user: null }) });
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Private clients page')).not.toBeInTheDocument();
  });

  it('shows a loader while the session is being checked', () => {
    renderWithProviders(routes, { path: '/clients', auth: fakeAuth({ status: 'loading', user: null }) });
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('offers a retry when the server is unreachable', () => {
    renderWithProviders(routes, {
      path: '/clients',
      auth: fakeAuth({ status: 'error', user: null, error: new Error('The server is not responding.') }),
    });
    expect(screen.getByText('The server is not responding.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('PublicOnlyRoute', () => {
  it('sends a logged-in user from /login to the dashboard', () => {
    renderWithProviders(routes, { path: '/login' });
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});
