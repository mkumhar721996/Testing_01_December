import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('renders the New run screen in the shell', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'New run' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New run' })).toHaveAttribute('aria-current', 'page');
  });
});
