import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { mockFetch } from '../testUtils';

beforeEach(() => window.history.pushState({}, '', '/set-password?token=abc'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function submit(password: string, confirm: string) {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
}

describe('SetPasswordScreen', () => {
  it('sets the password and links to sign in', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 401 },
      'POST /api/auth/set-password': { status: 204 },
    });
    render(<App />);
    await screen.findByLabelText('New password');
    submit('correct-horse-1', 'correct-horse-1');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('refuses mismatched passwords without calling the API', async () => {
    const f = mockFetch({ 'GET /api/auth/me': { status: 401 } });
    render(<App />);
    await screen.findByLabelText('New password');
    submit('correct-horse-1', 'different-one-1');
    expect(screen.getByRole('alert')).toHaveTextContent('The passwords do not match.');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('shows the expired link message', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 401 },
      'POST /api/auth/set-password': { status: 400, body: { detail: 'x' } },
    });
    render(<App />);
    await screen.findByLabelText('New password');
    submit('correct-horse-1', 'correct-horse-1');
    expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired or was already used.');
  });
});
