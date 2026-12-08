import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import App from './App';

vi.mock('./menu/api', () => ({
  fetchMenu: vi.fn().mockResolvedValue({ currency: 'USD', categories: [] }),
}));

describe('App', () => {
  it('renders the menu page', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Menu', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("The menu isn't published yet")).toBeInTheDocument();
  });
});
