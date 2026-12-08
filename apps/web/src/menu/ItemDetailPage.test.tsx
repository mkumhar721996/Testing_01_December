import { fireEvent, render, screen } from '@testing-library/react';
import ItemDetailPage from './ItemDetailPage';
import { fetchItem, ItemNotFoundError } from './api';
import { margherita } from './fixtures';

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchItem: vi.fn(),
}));

describe('ItemDetailPage', () => {
  beforeEach(() => vi.mocked(fetchItem).mockReset());

  it('shows a loading state, then the item', async () => {
    vi.mocked(fetchItem).mockResolvedValueOnce(margherita);
    render(<ItemDetailPage itemId={1} />);
    expect(screen.getByText('Loading dish details…')).toBeVisible();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Margherita pizza' }),
    ).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    vi.mocked(fetchItem).mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(margherita);
    render(<ItemDetailPage itemId={1} />);
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load this dish");
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Margherita pizza' }),
    ).toBeInTheDocument();
  });

  it('shows a not-found message', async () => {
    vi.mocked(fetchItem).mockRejectedValueOnce(new ItemNotFoundError());
    render(<ItemDetailPage itemId={9} />);
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't find this dish");
  });
});
