import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { fetchMenu } from '../api/menu';
import { sampleMenu, margherita } from '../test/fixtures';

vi.mock('../api/menu', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/menu')>()),
  fetchMenu: vi.fn(),
}));

const mockFetch = vi.mocked(fetchMenu);

beforeEach(() => {
  localStorage.clear();
  mockFetch.mockReset();
  mockFetch.mockResolvedValue(sampleMenu());
});

describe('MenuPage', () => {
  it('shows the menu without a sign-in prompt', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Menu' })).toBeInTheDocument();
    await screen.findByText('Tomato bruschetta');
    expect(screen.queryByText(/sign in/i)).toBeNull();
  });

  it('lists each item under its own category with name and price', async () => {
    render(<App />);
    const pizzas = await screen.findByRole('region', { name: 'Pizzas' });
    expect(within(pizzas).getByText('Margherita pizza')).toBeInTheDocument();
    const starters = screen.getByRole('region', { name: 'Starters' });
    expect(within(starters).queryByText('Margherita pizza')).toBeNull();
    expect(screen.getByText('Tomato bruschetta')).toBeInTheDocument();
    expect(screen.getByText('$7.50')).toBeInTheDocument();
  });

  it('does not add a sold-out item', async () => {
    localStorage.setItem('cart', JSON.stringify({ count: 2, totalCents: 10000 }));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Add Mushroom arancini/ }));
    expect(screen.getByRole('button', { name: 'Open cart: 2 items, total $100.00' })).toBeInTheDocument();
    expect(screen.getByText('Mushroom arancini is sold out and was not added')).toBeInTheDocument();
  });

  it('adds an available item and updates the cart count and total in place', async () => {
    localStorage.setItem('cart', JSON.stringify({ count: 2, totalCents: 10000 }));
    const url = window.location.href;
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Add Garlic bread/ }));
    expect(
      screen.getByRole('button', { name: 'Open cart: 3 items, total $105.00' }),
    ).toBeInTheDocument();
    expect(window.location.href).toBe(url);
  });

  it('opens the drawer for an item with options and adds it once chosen', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Choose options Margherita pizza/ }));
    const add = screen.getByRole('button', { name: /Add to cart/ });
    expect(add).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Medium, 12 in/));
    fireEvent.click(screen.getByLabelText(/Classic/));
    fireEvent.click(add);
    expect(screen.getByRole('button', { name: 'Open cart: 1 items, total $15.00' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows staff changes after Refresh menu', async () => {
    render(<App />);
    expect(await screen.findByText('$12.00', { exact: false })).toBeInTheDocument();
    mockFetch.mockResolvedValue(
      sampleMenu({
        categories: [
          {
            id: 2,
            name: 'Pizzas',
            items: [{ ...margherita, price_cents: 1300 }],
          },
        ],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh menu' }));
    expect(await screen.findByText('$13.00', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Tomato bruschetta')).toBeNull();
  });

  it('refetches when the tab becomes visible', async () => {
    render(<App />);
    await screen.findByText('Tomato bruschetta');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));
  });

  it('shows a busy skeleton while loading', () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    const { container } = render(<App />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows the empty state', async () => {
    mockFetch.mockResolvedValue({ version: 'v', categories: [] });
    render(<App />);
    expect(await screen.findByText('The menu is empty right now')).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    mockFetch.mockRejectedValueOnce(new Error('down'));
    render(<App />);
    expect(await screen.findByText("We couldn't load the menu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Tomato bruschetta')).toBeInTheDocument();
  });
});
