import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import App from './App';
import { mockApi, press } from './testUtils';

const home = 'GET /api/home';

describe('App', () => {
  beforeEach(() => window.history.pushState({}, '', '/'));
  afterEach(() => vi.unstubAllGlobals());

  it('shows Sign in, not the app page, when signed out', async () => {
    mockApi({ [home]: { status: 401, body: { detail: { code: 'missing' } } } });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('Your week')).not.toBeInTheDocument();
  });

  it('explains an idle session end', async () => {
    mockApi({ [home]: { status: 401, body: { detail: { code: 'session_expired' } } } });
    render(<App />);
    expect(
      await screen.findByText(/Your session ended after 30 minutes without activity/),
    ).toBeInTheDocument();
  });

  it('returns to Sign in after sign-out', async () => {
    mockApi({
      [home]: { status: 200, body: { role: 'employee', view: 'employee' } },
      'POST /api/auth/sign-out': { status: 204 },
    });
    render(<App />);
    await screen.findByText('Your week');
    press('Sign out');
    expect(await screen.findByText(/You have signed out/)).toBeInTheDocument();
    expect(screen.queryByText('Your week')).not.toBeInTheDocument();
  });
});
