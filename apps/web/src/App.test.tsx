import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the School Manager heading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<App />);
    expect(screen.getByRole('heading', { name: 'School Manager' })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
