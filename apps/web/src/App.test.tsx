import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('redirects / to the Sign in screen', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/sign-in');
  });

  it('renders the home placeholder', () => {
    window.history.pushState({}, '', '/home');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
  });
});
