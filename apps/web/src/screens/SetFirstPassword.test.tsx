import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testUtils';
import SetFirstPassword from './SetFirstPassword';

afterEach(() => vi.unstubAllGlobals());

const link = { status: 200, body: { email: 'new@example.com' } };

function submit(password: string) {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
}

describe('SetFirstPassword', () => {
  it('shows the invited email', async () => {
    mockFetch(link);
    render(<SetFirstPassword token="t" onNavigate={() => {}} />);
    expect(await screen.findByText('new@example.com')).toBeInTheDocument();
  });

  it('refuses 7 characters without posting (AC12)', async () => {
    const fetchMock = mockFetch(link);
    render(<SetFirstPassword token="t" onNavigate={() => {}} />);
    await screen.findByText('new@example.com');
    submit('1234567');
    expect(
      screen.getByText('Use at least 8 characters. This password has 7.'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows the expired alert on 410', async () => {
    mockFetch({ status: 410, body: { detail: 'gone' } });
    render(<SetFirstPassword token="t" onNavigate={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('expired or was already used');
  });

  it('shows success on 200', async () => {
    mockFetch(link, { status: 200, body: { status: 'password_set' } });
    render(<SetFirstPassword token="t" onNavigate={() => {}} />);
    await screen.findByText('new@example.com');
    submit('12345678');
    expect(
      await screen.findByText('Password set. Your account has the admin role.'),
    ).toBeInTheDocument();
  });
});
