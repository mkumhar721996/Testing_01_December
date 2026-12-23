import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

const login = {
  startFacebookLogin: () => Promise.resolve({ status: 'connected' as const, accessToken: 't' }),
  signInWithFacebook: () => Promise.resolve({ id: '1', name: 'Jane' }),
};

describe('App', () => {
  beforeEach(() => window.history.pushState({}, '', '/'));

  it('renders the login page at /', () => {
    render(<App login={login} />);
    expect(screen.getByRole('heading', { name: 'Sign in to Acme' })).toBeInTheDocument();
  });

  it.each(['Continue with Facebook', 'Sign up with Facebook'])(
    'shows the home page after %s succeeds',
    async (name) => {
      render(<App login={login} />);
      fireEvent.click(screen.getByRole('button', { name }));
      expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument();
      expect(screen.getByText(/Jane/)).toBeInTheDocument();
      expect(window.location.pathname).toBe('/home');
    },
  );

  it('stays on /login with an error when Facebook login fails', async () => {
    window.history.pushState({}, '', '/login');
    render(<App login={{ ...login, startFacebookLogin: () => Promise.resolve({ status: 'error' }) }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Facebook' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });
});
