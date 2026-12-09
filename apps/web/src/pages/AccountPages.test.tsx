import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach } from 'vitest';
import ForgotPasswordPage from './ForgotPasswordPage';
import ResetPasswordPage from './ResetPasswordPage';
import VerifyEmailPage from './VerifyEmailPage';
import VerifyRequiredPage from './VerifyRequiredPage';
import { mockFetch } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

function type(el: HTMLElement, value: string) {
  fireEvent.change(el, { target: { value } });
}

describe('ForgotPasswordPage', () => {
  it('sends the link and names the address', async () => {
    const f = mockFetch(202, { status: 'accepted' });
    render(<ForgotPasswordPage />);
    type(screen.getByLabelText('Email'), 'maria@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByText(/maria@example.com/)).toBeInTheDocument();
    expect(f).toHaveBeenCalled();
  });

  it('rejects an invalid email', () => {
    render(<ForgotPasswordPage />);
    type(screen.getByLabelText('Email'), 'nope');
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Enter an email address in the format name@example.com.')).toBeVisible();
  });
});

describe('ResetPasswordPage', () => {
  beforeEach(() => window.history.pushState({}, '', '/reset-password?token=abc'));

  it('resets with a matching password', async () => {
    mockFetch(204);
    render(<ResetPasswordPage />);
    type(await screen.findByLabelText('New password'), 'New-pass-9999');
    type(screen.getByLabelText('Confirm new password'), 'other-pass-1');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('The passwords do not match.')).toBeVisible();
    type(screen.getByLabelText('Confirm new password'), 'New-pass-9999');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeInTheDocument();
  });

  it('offers a new link when expired', async () => {
    mockFetch(410, { detail: { code: 'link_expired' } });
    render(<ResetPasswordPage />);
    expect(
      await screen.findByRole('heading', { name: 'This reset link has expired' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request a new link' })).toBeInTheDocument();
  });

  it('offers a new link when already used', async () => {
    mockFetch(410, { detail: { code: 'link_used' } });
    render(<ResetPasswordPage />);
    expect(
      await screen.findByRole('heading', { name: 'This reset link was already used' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request a new link' })).toBeInTheDocument();
  });
});

describe('VerifyEmailPage', () => {
  beforeEach(() => window.history.pushState({}, '', '/verify-email?token=abc'));

  it('shows verified', async () => {
    mockFetch(200, { email: 'maria@example.com' });
    render(<VerifyEmailPage />);
    expect(
      await screen.findByRole('heading', { name: 'Email address verified' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
  });

  it.each([
    ['link_expired', 'This verification link has expired'],
    ['link_used', 'This verification link was already used'],
  ])('offers a new link for %s', async (code, heading) => {
    mockFetch(410, { detail: { code } });
    render(<VerifyEmailPage />);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    const f = mockFetch(202);
    fireEvent.click(screen.getByRole('button', { name: 'Send a new verification link' }));
    await waitFor(() => expect(f).toHaveBeenCalled());
    expect(await screen.findByText(/new verification link is on its way/)).toBeInTheDocument();
  });
});

describe('VerifyRequiredPage', () => {
  it('says the order was not placed', () => {
    render(<VerifyRequiredPage />);
    expect(screen.getByRole('heading', { name: 'Verify your email to order' })).toBeInTheDocument();
    expect(screen.getByText('Your order has not been placed.')).toBeInTheDocument();
  });
});
