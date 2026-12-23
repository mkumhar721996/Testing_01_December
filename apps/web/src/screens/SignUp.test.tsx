import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testUtils';
import SignUp from './SignUp';

const GENERIC =
  "We couldn't create an account with those details. Check them and try again, or sign in if you have an account.";

afterEach(() => vi.unstubAllGlobals());

function fill(password: string) {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

const props = { onNavigate: () => {}, onSignedUp: () => {} };

describe('SignUp', () => {
  it('refuses 7 characters without a request (AC10)', () => {
    const fetchMock = mockFetch({ status: 201 });
    render(<SignUp {...props} />);
    fill('1234567');
    expect(
      screen.getByText('Use at least 8 characters. This password has 7.'),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates the account with 8 characters (AC1, AC11)', async () => {
    const fetchMock = mockFetch({ status: 201, body: { email: 'a@example.com', role: 'customer' } });
    render(<SignUp {...props} />);
    fill('12345678');
    expect(await screen.findByText('Account created with the customer role.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows the live character count', () => {
    render(<SignUp {...props} />);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'abc' } });
    expect(screen.getByText(/3 so far/)).toBeInTheDocument();
  });

  it('shows the generic refusal on a 400, never "already registered" (AC9)', async () => {
    mockFetch({ status: 400, body: { detail: GENERIC } });
    render(<SignUp {...props} />);
    fill('12345678');
    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    expect(document.body.textContent).not.toMatch(/already registered/i);
  });

  it('hands the email on when the person chooses Sign in', async () => {
    mockFetch({ status: 201, body: { email: 'a@example.com', role: 'customer' } });
    const onSignedUp = vi.fn();
    render(<SignUp onNavigate={() => {}} onSignedUp={onSignedUp} />);
    fill('12345678');
    await screen.findByText('Account created with the customer role.');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(onSignedUp).toHaveBeenCalledWith('a@example.com'));
  });
});
