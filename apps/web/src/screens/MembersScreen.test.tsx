import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { mockFetch, USER } from '../testUtils';

beforeEach(() => window.history.pushState({}, '', '/members'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const MEMBER = {
  id: '1',
  name: 'Priya Raman',
  email: 'priya@example.com',
  created_at: '2026-11-02T10:00:00Z',
  status: 'Active',
};

async function fillAndSubmit() {
  fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Full name'), {
    target: { value: 'Jun Watanabe' },
  });
  fireEvent.change(within(dialog).getByLabelText('Email'), {
    target: { value: 'jun@example.com' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create account' }));
}

describe('MembersScreen', () => {
  it('lists members with a status badge that has text', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/members': { status: 200, body: [MEMBER] },
    });
    render(<App />);
    expect(await screen.findByText('priya@example.com')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('shows confirmation after creating an account', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/members': { status: 200, body: [MEMBER] },
      'POST /api/members': {
        status: 201,
        body: { ...MEMBER, id: '2', name: 'Jun Watanabe', email: 'jun@example.com', status: 'Invited' },
      },
    });
    render(<App />);
    await fillAndSubmit();
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Account created for Jun Watanabe');
    expect(status).toHaveTextContent('We emailed jun@example.com a link to set their own password.');
    expect(screen.getByText('Invited')).toBeInTheDocument();
  });

  it('shows an error and a way back to the form when creation fails', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/members': { status: 200, body: [MEMBER] },
      'POST /api/members': { status: 502, body: { detail: 'x' } },
    });
    render(<App />);
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't create the account.");
    fireEvent.click(screen.getByRole('button', { name: 'Back to the form' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    mockFetch({
      'GET /api/auth/me': { status: 200, body: USER },
      'GET /api/members': { status: 200, body: [] },
    });
    render(<App />);
    expect(await screen.findByText('No team members yet')).toBeInTheDocument();
  });
});
