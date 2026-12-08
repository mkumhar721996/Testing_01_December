import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import MenuPage from './MenuPage';
import { fetchMenu } from './api';
import type { Menu } from './types';

vi.mock('./api');

const menu: Menu = {
  currency: 'USD',
  categories: [
    {
      id: 1,
      name: 'Starters',
      items: [
        {
          id: 1,
          name: 'Burrata',
          description: 'Creamy burrata',
          price_cents: 1150,
          photo_url: 'https://x/burrata.jpg',
          available: true,
        },
        {
          id: 2,
          name: 'Soup',
          description: 'Daily soup',
          price_cents: 750,
          photo_url: null,
          available: true,
        },
      ],
    },
    {
      id: 2,
      name: 'Mains',
      items: [
        {
          id: 3,
          name: 'Pizza',
          description: 'Margherita',
          price_cents: 1300,
          photo_url: 'https://x/pizza.jpg',
          available: true,
        },
        {
          id: 4,
          name: 'Ragu',
          description: 'Beef',
          price_cents: 1750,
          photo_url: 'https://x/ragu.jpg',
          available: false,
        },
        {
          id: 5,
          name: 'Bass',
          description: 'Fish',
          price_cents: 2100,
          photo_url: null,
          available: true,
        },
      ],
    },
  ],
};

const mockFetch = vi.mocked(fetchMenu);

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockResolvedValue(menu);
});

function card(name: string) {
  return screen.getByRole('heading', { name }).closest('li') as HTMLElement;
}

describe('MenuPage', () => {
  it('lists items under their category (AC1, AC5)', async () => {
    render(<MenuPage />);
    const starters = await screen.findByRole('region', { name: 'Starters' });
    expect(within(starters).getByRole('heading', { name: 'Burrata' })).toBeInTheDocument();
    expect(within(starters).getByText('$11.50')).toBeInTheDocument();
    expect(within(starters).getByText('Creamy burrata')).toBeInTheDocument();
    expect(within(starters).getByRole('img', { name: 'Photo of Burrata' })).toBeInTheDocument();
    const mains = screen.getByRole('region', { name: 'Mains' });
    expect(within(mains).getByRole('heading', { name: 'Pizza' })).toBeInTheDocument();
  });

  it('marks availability (AC2, AC3)', async () => {
    render(<MenuPage />);
    await screen.findByRole('region', { name: 'Mains' });
    expect(within(card('Pizza')).getByText('Available')).toBeInTheDocument();
    expect(within(card('Ragu')).getByText('Sold out')).toBeInTheDocument();
  });

  it('disables ordering only for unavailable items (AC4)', async () => {
    render(<MenuPage />);
    await screen.findByRole('region', { name: 'Mains' });
    expect(screen.getByRole('button', { name: 'Add Ragu to order, unavailable' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add Pizza to order' })).toBeEnabled();
  });

  it('needs no sign-in and offers no admin controls (AC6, AC7)', async () => {
    render(<MenuPage />);
    await screen.findByRole('region', { name: 'Mains' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/sign in|log in/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /edit|delete|mark|toggle|sold out/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('summarises the non-empty categories (AC9)', async () => {
    render(<MenuPage />);
    expect(await screen.findByRole('status')).toHaveTextContent('5 dishes in 2 categories');
    expect(screen.queryByRole('region', { name: 'Seasonal specials' })).not.toBeInTheDocument();
  });

  it('shows the empty state and reloads (AC9)', async () => {
    mockFetch.mockResolvedValueOnce({ currency: 'USD', categories: [] });
    render(<MenuPage />);
    expect(await screen.findByText("The menu isn't published yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reload the menu' }));
    expect(await screen.findByRole('region', { name: 'Starters' })).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('shows a text placeholder when there is no photo (AC10)', async () => {
    render(<MenuPage />);
    await screen.findByRole('region', { name: 'Starters' });
    const soup = card('Soup');
    expect(within(soup).getByText('No photo yet')).toBeInTheDocument();
    expect(within(soup).queryByRole('img')).not.toBeInTheDocument();
  });

  it('swaps a failed photo for the placeholder (AC10)', async () => {
    render(<MenuPage />);
    await screen.findByRole('region', { name: 'Starters' });
    const burrata = card('Burrata');
    fireEvent.error(within(burrata).getByRole('img', { name: 'Photo of Burrata' }));
    expect(within(burrata).getByText('No photo yet')).toBeInTheDocument();
    expect(within(burrata).queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows a busy skeleton while loading', async () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    const { container } = render(<MenuPage />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows an error and retries', async () => {
    mockFetch.mockRejectedValueOnce(new Error('boom'));
    render(<MenuPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the menu");
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Starters' })).toBeInTheDocument();
  });
});
