import { render, screen } from '@testing-library/react';
import App from './App';

vi.mock('./api/menu', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api/menu')>()),
  fetchMenu: () => Promise.resolve({ version: 'v', categories: [] }),
}));

describe('App', () => {
  it('renders the Menu heading', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Menu' })).toBeInTheDocument();
  });
});
