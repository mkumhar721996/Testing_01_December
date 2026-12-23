import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { mockFetch, USER } from '../testUtils';

const GENERIC = "We couldn't sign you in. Check your email and password and try again.";

beforeEach(() => window.history.pushState({}, '', '/sign-in'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function submit(email: string, password: string) {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('SignInScreen', () => {
  it('reaches the dashboard on success', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 401 },
      'POST /api/auth/sign-in': { status: 200, body: USER },
      'GET /api/runs': { status: 200, body: [] },
    });
    render(<App />);
    await submit('priya@example.com', 'correct-horse-1');
    expect(await screen.findByRole('heading', { name: 'Runs' })).toBeInTheDocument();
  });

  it('shows no company login option', async () => {
    mockFetch({ 'GET /api/auth/me': { status: 401 } });
    render(<App />);
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(screen.queryByRole('button', { name: /company|sso|single sign/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Sign in' })).toHaveLength(1);
  });

  it('offers no way to create an account', async () => {
    mockFetch({ 'GET /api/auth/me': { status: 401 } });
    render(<App />);
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(screen.queryByText(/create account|sign up|register/i)).toBeNull();
  });

  it('stays on the sign-in screen after a refusal with the generic message', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 401 },
      'POST /api/auth/sign-in': { status: 401, body: { detail: GENERIC } },
    });
    render(<App />);
    await submit('priya@example.com', 'wrong-password');
    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('priya@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });
});
