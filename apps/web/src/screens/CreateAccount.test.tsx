import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, type Reply } from '../testUtils';
import CreateAccount from './CreateAccount';

afterEach(() => vi.unstubAllGlobals());

const me: Reply = { status: 200, body: { email: 'root@example.com', role: 'admin' } };
const root = {
  id: 1,
  email: 'root@example.com',
  role: 'admin',
  status: 'active',
  created_at: '2026-12-01T00:00:00Z',
};
const created = { ...root, id: 2, email: 'new@example.com', status: 'invitation_sent' };

function route(map: Record<string, Reply>) {
  return mockFetch((url) => map[url] ?? { status: 500 });
}

function add(email: string) {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account and send link' }));
}

describe('CreateAccount', () => {
  it('shows skeleton rows while loading', () => {
    mockFetch(() => ({ status: 200, body: [] }));
    const { container } = render(<CreateAccount onNavigate={() => {}} />);
    expect(container.querySelectorAll('.skeleton')).toHaveLength(3);
  });

  it('shows the empty state when no other accounts exist', async () => {
    route({ '/api/auth/me': me, '/api/admin/accounts': { status: 200, body: [] } });
    render(<CreateAccount onNavigate={() => {}} />);
    expect(await screen.findByText('No other accounts yet')).toBeInTheDocument();
  });

  it('creates an account and shows the sent notice and a new row (AC5, AC13)', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/auth/me') return me;
      if (url === '/api/admin/accounts') return { status: 200, body: [root] };
      return { status: 500 };
    });
    render(<CreateAccount onNavigate={() => {}} />);
    await screen.findByText('Add an admin account');
    await screen.findByText('Active');
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST')
        return new Response(JSON.stringify({ ...created, email_sent: true }), { status: 201 });
      return new Response(JSON.stringify([created, root]), { status: 200 });
    });
    add('new@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Account saved. We sent a first-password link to new@example.com.',
    );
    expect(await screen.findByText('Invitation sent')).toBeInTheDocument();
  });

  it('offers Resend link when the email could not be sent', async () => {
    const fetchMock = mockFetch((url) =>
      url === '/api/auth/me' ? me : { status: 200, body: [root] },
    );
    render(<CreateAccount onNavigate={() => {}} />);
    await screen.findByText('Active');
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? new Response(JSON.stringify({ ...created, email_sent: false }), { status: 201 })
        : new Response(JSON.stringify([created, root]), { status: 200 }),
    );
    add('new@example.com');
    expect(await screen.findByRole('button', { name: 'Resend link' })).toBeInTheDocument();
  });

  it.each([401, 403])('shows the forbidden state on %i (AC6, AC7)', async (status) => {
    mockFetch({ status, body: { detail: 'no' } });
    render(<CreateAccount onNavigate={() => {}} />);
    expect(await screen.findByText('Only admins can create admin accounts')).toBeInTheDocument();
  });
});
