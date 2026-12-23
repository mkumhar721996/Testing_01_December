import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testUtils';
import SignIn from './SignIn';

afterEach(() => vi.unstubAllGlobals());

const props = { onNavigate: () => {}, notice: false, initialEmail: '' };

function submit() {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-horse' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('SignIn', () => {
  it('shows the one generic message on 401 (AC4)', async () => {
    mockFetch({ status: 401, body: { detail: 'The email address or password is incorrect.' } });
    render(<SignIn {...props} />);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email address or password is incorrect.',
    );
  });

  it('shows the locked message with Back to sign in on 429 (AC15)', async () => {
    mockFetch({ status: 429, body: { detail: 'Too many failed sign-in attempts. Try again in 15 minutes.' } });
    render(<SignIn {...props} />);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many failed sign-in attempts.');
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
  });

  it('shows signed in with the Customer badge on 200 (AC2, AC3, AC14, AC16)', async () => {
    mockFetch({ status: 200, body: { email: 'a@example.com', role: 'customer' } });
    render(<SignIn {...props} />);
    submit();
    expect(await screen.findByText('You are signed in.')).toBeInTheDocument();
    expect(screen.getByText('Customer')).toBeInTheDocument();
  });

  it('shows the Admin badge for an admin (AC8)', async () => {
    mockFetch({ status: 200, body: { email: 'root@example.com', role: 'admin' } });
    render(<SignIn {...props} />);
    submit();
    expect(await screen.findByText('Admin')).toBeInTheDocument();
  });

  it('shows the notice after sign-up (AC2)', () => {
    render(<SignIn {...props} notice initialEmail="a@example.com" />);
    expect(
      screen.getByText('Account created. Sign in with the email address and password you just chose.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('a@example.com');
  });
});
