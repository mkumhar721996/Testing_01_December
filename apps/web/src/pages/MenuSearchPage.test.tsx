import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import MenuSearchPage from './MenuSearchPage';
import type { MenuSearchResult } from '../api/menuSearch';

function item(id: number, name: string, category: string, extra = {}): MenuSearchResult {
  return {
    id,
    name,
    description: `About ${name}`,
    price_cents: 600,
    photo_url: null,
    available: true,
    category,
    matched_in: 'name',
    ...extra,
  };
}

const lemon = [
  item(1, 'Lemon sorbet', 'Desserts', { available: false }),
  item(2, 'Fresh lemonade', 'Drinks'),
  item(3, 'Crispy calamari', 'Starters', { matched_in: 'description' }),
];

function respond(body: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function type(value: string) {
  fireEvent.change(screen.getByLabelText('Search dishes'), { target: { value } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
}

describe('MenuSearchPage', () => {
  it('starts idle with no request and no sign-in prompt', () => {
    render(<MenuSearchPage />);
    expect(screen.getByText('Find a dish quickly')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/sign in/i, { selector: 'button, a, h1, h2' })).toBeNull();
  });

  it('lists matches from several categories in one list', async () => {
    fetchMock.mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    await type('lemon');
    expect(fetchMock).toHaveBeenCalledWith('/menu/search?q=lemon', expect.anything());
    const list = screen.getByRole('list', { name: 'Search results' });
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByText('3 dishes match “lemon”')).toBeInTheDocument();
    expect(screen.getByText('Desserts')).toBeInTheDocument();
    expect(screen.getByText('Drinks')).toBeInTheDocument();
  });

  it('shows the no-results message and clear returns to idle', async () => {
    fetchMock.mockReturnValue(respond([]));
    render(<MenuSearchPage />);
    await type('xylophone');
    expect(screen.getByText('No dishes match your search')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    // The field's "×" button and the empty state's button share the name; use the latter.
    fireEvent.click(screen.getByText('Clear search'));
    expect(screen.getByLabelText('Search dishes')).toHaveValue('');
    expect(screen.getByText('Find a dish quickly')).toBeInTheDocument();
  });

  it('shows a loading state while the request is pending', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { container } = render(<MenuSearchPage />);
    await type('lemon');
    expect(screen.getByText('Searching…')).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows an error and retries', async () => {
    fetchMock.mockReturnValueOnce(respond({}, false)).mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    await type('lemon');
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't search the menu");
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('list', { name: 'Search results' })).toBeInTheDocument();
  });

  it('uses the singular heading for one match', async () => {
    fetchMock.mockReturnValue(respond([item(1, 'Tiramisu', 'Desserts')]));
    render(<MenuSearchPage />);
    await type('tiramisu');
    expect(screen.getByText('1 dish matches “tiramisu”')).toBeInTheDocument();
  });

  it('sends only the final term after fast typing', async () => {
    fetchMock.mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    const field = screen.getByLabelText('Search dishes');
    fireEvent.change(field, { target: { value: 'l' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    fireEvent.change(field, { target: { value: 'lem' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/menu/search?q=lem', expect.anything());
  });

  it('trims the term before searching', async () => {
    fetchMock.mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    await type('  lemon  ');
    expect(fetchMock).toHaveBeenCalledWith('/menu/search?q=lemon', expect.anything());
  });

  it('does not request anything for a blank term', async () => {
    render(<MenuSearchPage />);
    await type('   ');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText('Find a dish quickly')).toBeInTheDocument();
  });

  it('shows the error alert when the request rejects', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    render(<MenuSearchPage />);
    await type('lemon');
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't search the menu");
    expect(screen.queryByText('No dishes match your search')).toBeNull();
  });

  it('shows no sign-in prompt after a search', async () => {
    fetchMock.mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    await type('lemon');
    expect(screen.queryByText(/sign in/i, { selector: 'button, a, h1, h2' })).toBeNull();
  });

  it('searches immediately on submit', async () => {
    fetchMock.mockReturnValue(respond(lemon));
    render(<MenuSearchPage />);
    fireEvent.change(screen.getByLabelText('Search dishes'), { target: { value: 'lemon' } });
    await act(async () => {
      fireEvent.submit(screen.getByRole('search'));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
