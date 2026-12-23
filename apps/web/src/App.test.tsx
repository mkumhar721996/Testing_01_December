import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { mockFetch } from './testUtils';

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState(null, '', '/');
});

describe('App', () => {
  it('renders the Sign in heading on /sign-in', () => {
    window.history.pushState(null, '', '/sign-in');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows the forbidden state for a signed-out /admin/accounts (AC7)', async () => {
    mockFetch({ status: 401, body: { detail: 'Not signed in.' } });
    window.history.pushState(null, '', '/admin/accounts');
    render(<App />);
    expect(await screen.findByText('Only admins can create admin accounts')).toBeInTheDocument();
  });

  it('reads the token on /set-password', async () => {
    const fetchMock = mockFetch({ status: 200, body: { email: 'new@example.com' } });
    window.history.pushState(null, '', '/set-password?token=abc');
    render(<App />);
    expect(await screen.findByText('new@example.com')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/first-password/abc');
  });
});
