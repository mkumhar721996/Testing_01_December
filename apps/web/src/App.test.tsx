import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders the heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'comp_web_app' })).toBeInTheDocument();
  });
});
