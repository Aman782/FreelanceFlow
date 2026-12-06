import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http.js';
import { fakeAuth, renderWithProviders, Route } from '../test/renderWithProviders.jsx';
import LoginPage from './LoginPage.jsx';

function renderLogin(auth) {
  renderWithProviders([<Route key="login" path="/login" element={<LoginPage />} />], { path: '/login', auth });
}

describe('LoginPage', () => {
  it('validates in the browser before calling the API', async () => {
    const auth = fakeAuth({ status: 'anonymous', user: null });
    renderLogin(auth);

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('submits the credentials', async () => {
    const auth = fakeAuth({ status: 'anonymous', user: null, login: vi.fn().mockResolvedValue({}) });
    renderLogin(auth);

    await userEvent.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(auth.login).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'password123' });
  });

  it("shows the server's message when the credentials are wrong", async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    renderLogin(fakeAuth({ status: 'anonymous', user: null, login }));

    await userEvent.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('explains when the session has ended', () => {
    renderLogin(fakeAuth({ status: 'anonymous', user: null, sessionExpired: true }));
    expect(screen.getByText(/session has ended/i)).toBeInTheDocument();
  });
});
