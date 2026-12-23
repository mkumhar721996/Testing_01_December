import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { calls, mockFetch, USER } from './testUtils';

beforeEach(() => window.history.pushState({}, '', '/'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('a signed-in user can reach every screen and action', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/runs': { status: 200, body: [] },
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Runs' })).toBeInTheDocument();
    for (const name of ['Runs', 'Team members', 'New run']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
    expect(screen.getByText('Signed in as Priya Raman')).toBeInTheDocument();
  });

  it('shows the Create account button on Team members', async () => {
    window.history.pushState({}, '', '/members');
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/members': { status: 200, body: [] },
    });
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Create account' })).toBeEnabled();
  });

  it('signed out Runs shows no run content', async () => {
    const fetchMock = mockFetch({ 'GET /api/auth/me': { status: 401, body: {} } });
    render(<App />);
    expect(await screen.findByText('Sign in to see test runs')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/RUN-/)).toBeNull();
    expect(calls(fetchMock, 'GET /api/runs')).toHaveLength(0);
  });

  it('signed out Team members offers no Create account button', async () => {
    window.history.pushState({}, '', '/members');
    mockFetch({ 'GET /api/auth/me': { status: 401, body: {} } });
    render(<App />);
    expect(await screen.findByText('Sign in to see test runs')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create account/i })).toBeNull();
  });

  it('shows the Sign in screen from the sign-in path when signed out', async () => {
    window.history.pushState({}, '', '/sign-in');
    mockFetch({ 'GET /api/auth/me': { status: 401, body: {} } });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('keeps a signed-in user on the set-password link', async () => {
    window.history.pushState({}, '', '/set-password?token=abc');
    mockFetch({ 'GET /api/auth/me': { status: 200, body: USER } });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Set your password' })).toBeInTheDocument();
    expect(window.location.pathname + window.location.search).toBe('/set-password?token=abc');
  });
});
