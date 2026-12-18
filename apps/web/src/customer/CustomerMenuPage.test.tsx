import { render, screen } from '@testing-library/react';
import CustomerMenuPage from './CustomerMenuPage';

const page = (items: unknown[], categories: unknown[]) => ({
  ok: true,
  status: 200,
  json: async () => ({ categories, items, total: items.length, limit: 50, offset: 0 }),
});

const arancini = {
  id: 2,
  category_id: 1,
  name: 'Mushroom arancini',
  description: 'Four crisp risotto balls.',
  price: '8.50',
  sold_out: true,
  options: [],
};

afterEach(() => vi.unstubAllGlobals());

describe('CustomerMenuPage', () => {
  it('fetches the menu on every mount (AC9)', async () => {
    const fetchMock = vi.fn(async () => page([arancini], [{ id: 1, name: 'Starters' }]));
    vi.stubGlobal('fetch', fetchMock);
    const first = render(<CustomerMenuPage />);
    await screen.findByText('Mushroom arancini');
    first.unmount();
    render(<CustomerMenuPage />);
    await screen.findByText('Mushroom arancini');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows a sold-out item disabled (AC10)', async () => {
    vi.stubGlobal('fetch', async () => page([arancini], [{ id: 1, name: 'Starters' }]));
    render(<CustomerMenuPage />);
    expect(
      await screen.findByRole('button', { name: 'Add Mushroom arancini (sold out)' }),
    ).toBeDisabled();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('shows the empty state when nothing is listed (AC12)', async () => {
    vi.stubGlobal('fetch', async () => page([], []));
    render(<CustomerMenuPage />);
    expect(await screen.findByText('The menu is empty right now')).toBeInTheDocument();
  });

  it('shows an error with Try again', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500, json: async () => ({}) }));
    render(<CustomerMenuPage />);
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
