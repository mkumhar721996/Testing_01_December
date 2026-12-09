import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import SignInPage from './SignInPage';
import { mockFetch } from '../testUtils';

const EMAIL_ERROR = 'Enter an email address in the format name@example.com.';

function regEmail() {
  return screen.getByLabelText('Email', { selector: '#reg-email' });
}

function type(el: HTMLElement, value: string) {
  fireEvent.change(el, { target: { value } });
}

beforeEach(() => window.history.pushState({}, '', '/sign-in'));
afterEach(() => vi.unstubAllGlobals());

describe('SignInPage', () => {
  it('shows registration beside sign in with no errors and no phone field', () => {
    render(<SignInPage />);
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/phone/i)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.querySelectorAll('.field-error')).toHaveLength(0);
  });

  it('shows the email format error and clears it when that field is edited', () => {
    render(<SignInPage />);
    type(screen.getByLabelText('Name'), 'Maria');
    type(regEmail(), 'maria.lopez@example');
    type(screen.getByLabelText('Password', { selector: '#reg-password' }), 'Basil-2481');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText(EMAIL_ERROR)).toBeVisible();
    expect(regEmail()).toHaveAttribute('aria-invalid', 'true');
    type(screen.getByLabelText('Name'), 'Maria L');
    expect(screen.getByText(EMAIL_ERROR)).toBeVisible();
    type(regEmail(), 'maria.lopez@example.com');
    expect(screen.queryByText(EMAIL_ERROR)).toBeNull();
  });

  it('creates the account and names the email address', async () => {
    mockFetch(201, { email: 'maria@example.com' });
    render(<SignInPage />);
    type(screen.getByLabelText('Name'), 'Maria');
    type(regEmail(), 'maria@example.com');
    type(screen.getByLabelText('Password', { selector: '#reg-password' }), 'Basil-2481');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Account created' })).toBeInTheDocument();
    expect(screen.getByText(/maria@example.com/)).toBeInTheDocument();
  });

  it('shows the sign-in error, swaps the button, and clears on edit', async () => {
    mockFetch(401, { detail: { code: 'invalid_credentials' } });
    render(<SignInPage />);
    type(screen.getByLabelText('Email', { selector: '#si-email' }), 'maria@example.com');
    type(screen.getByLabelText('Password', { selector: '#si-password' }), 'wrong');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is not right');
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    type(screen.getByLabelText('Password', { selector: '#si-password' }), 'wrong2');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('opens home after a successful sign in', async () => {
    mockFetch(200, { ok: true });
    render(<SignInPage />);
    type(screen.getByLabelText('Email', { selector: '#si-email' }), 'maria@example.com');
    type(screen.getByLabelText('Password', { selector: '#si-password' }), 'Basil-2481');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(window.location.pathname).toBe('/home'));
  });

  it('shows the paused card after too many attempts', async () => {
    mockFetch(429, { detail: { code: 'sign_in_paused' } });
    render(<SignInPage />);
    type(screen.getByLabelText('Email', { selector: '#si-email' }), 'maria@example.com');
    type(screen.getByLabelText('Password', { selector: '#si-password' }), 'Basil-2481');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Sign-in is paused' })).toBeInTheDocument();
  });

  it('shows the order and expired notices', () => {
    window.history.pushState({}, '', '/sign-in?reason=order');
    const { unmount } = render(<SignInPage />);
    expect(screen.getByText('Sign in or create an account to place your order.')).toBeVisible();
    unmount();
    window.history.pushState({}, '', '/sign-in?reason=expired');
    render(<SignInPage />);
    expect(screen.getByText(/signed out after 30 minutes of inactivity/)).toBeVisible();
  });

  it('opens home from the logo', () => {
    render(<SignInPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Acme Food' }));
    expect(window.location.pathname).toBe('/home');
  });
});
