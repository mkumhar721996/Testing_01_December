import { render, screen } from '@testing-library/react';
import App from './App';

const emptyMenu = { categories: [], items: [], total: 0, total_items: 0, item_limit: 500 };

beforeEach(() => {
  vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, json: async () => emptyMenu }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState(null, '', '/');
});

describe('App', () => {
  it('shows the customer menu by default', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Customer menu' })).toBeInTheDocument();
  });

  it('shows menu management on /staff/menu', async () => {
    window.history.pushState(null, '', '/staff/menu');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Menu management' })).toBeInTheDocument();
  });
});
