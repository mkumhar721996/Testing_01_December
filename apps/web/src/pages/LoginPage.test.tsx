import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from './LoginPage';
import type { FacebookResult } from '../auth/facebook';

type Deps = {
  startFacebookLogin?: () => Promise<FacebookResult>;
  signInWithFacebook?: (token: string) => Promise<{ id: string; name: string }>;
  onSignedIn?: (user: { id: string; name: string }) => void;
};

const connected = () => Promise.resolve<FacebookResult>({ status: 'connected', accessToken: 't' });
const jane = () => Promise.resolve({ id: '1', name: 'Jane' });

function renderPage(deps: Deps = {}) {
  return render(
    <LoginPage
      startFacebookLogin={connected}
      signInWithFacebook={jane}
      onSignedIn={() => {}}
      {...deps}
    />,
  );
}

describe('LoginPage', () => {
  it('shows a login section and a registration section (AC1)', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Sign in to Acme' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('shows a Facebook login control (AC2)', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Continue with Facebook' })).toBeEnabled();
  });

  it('shows the prototype text and controls (AC3)', () => {
    renderPage();
    expect(
      screen.getByText('Continue with your Facebook account, or create a new account.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('By continuing you agree to the Terms of Service and Privacy Policy.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up with Facebook' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to sign in' })).toBeInTheDocument();
    expect(screen.getByText('Already have an account?')).toBeInTheDocument();
  });

  it('has no input fields (AC4)', () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });

  it.each(['Continue with Facebook', 'Sign up with Facebook'])(
    'signs in with the %s button and reports the user (AC5)',
    async (name) => {
      const onSignedIn = vi.fn();
      const signInWithFacebook = vi.fn(jane);
      renderPage({ onSignedIn, signInWithFacebook });
      fireEvent.click(screen.getByRole('button', { name }));
      await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalledWith({ id: '1', name: 'Jane' }));
      expect(signInWithFacebook).toHaveBeenCalledWith('t');
    },
  );

  it.each([
    ['cancelled', () => Promise.resolve<FacebookResult>({ status: 'cancelled' }), jane],
    ['error', () => Promise.resolve<FacebookResult>({ status: 'error' }), jane],
    ['rejected sign-in', connected, () => Promise.reject(new Error('401'))],
  ])('stays on the page with an error when login is %s (AC6, AC7)', async (_n, start, sign) => {
    const onSignedIn = vi.fn();
    renderPage({ startFacebookLogin: start, signInWithFacebook: sign, onSignedIn });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Facebook' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't sign you in with Facebook. Try again.",
    );
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Sign in to Acme' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue with Facebook' })).toBeEnabled();
  });
});
