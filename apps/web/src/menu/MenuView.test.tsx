import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allItems, stubMenuFetch } from './fakeMenuApi';
import MenuView from './MenuView';

afterEach(() => vi.unstubAllGlobals());

async function renderMenu() {
  const fetchMock = stubMenuFetch();
  render(<MenuView />);
  await screen.findByRole('heading', { name: 'Starters' });
  return fetchMock;
}

const type = (term: string) =>
  fireEvent.change(screen.getByLabelText('Search the menu'), { target: { value: term } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('MenuView search', () => {
  it('AC1: lists only items of the selected category matching name or description, ignoring case', async () => {
    await renderMenu();
    press('Pizzas');
    type('TOMATO');
    await waitFor(() => expect(screen.queryByText('Tomato bruschetta')).not.toBeInTheDocument());
    expect(screen.getByText('Margherita pizza')).toBeInTheDocument();
    expect(screen.queryByText('Funghi pizza')).not.toBeInTheDocument();
    expect(screen.queryByText('Trofie al pesto')).not.toBeInTheDocument();
  });

  it('AC2 and AC3: shows a no-results state with a Clear search action', async () => {
    await renderMenu();
    press('Pizzas');
    type('pesto');
    expect(await screen.findByRole('heading', { name: /No items match “pesto”/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Clear search' }).length).toBeGreaterThan(0);
  });

  it('AC4: Clear search empties the term, presses All, lists the full menu and focuses the input', async () => {
    await renderMenu();
    press('Pizzas');
    type('pesto');
    await screen.findByRole('heading', { name: /No items match/ });

    const empty = screen.getByRole('heading', { name: /No items match/ }).closest('.empty-state')!;
    fireEvent.click(within(empty as HTMLElement).getByRole('button', { name: 'Clear search' }));

    const input = screen.getByLabelText('Search the menu');
    expect(input).toHaveValue('');
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() =>
      expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3),
    );
    expect(screen.getByText('Carbonara')).toBeInTheDocument();
    expect(screen.getAllByText(/pizza|bruschetta|Arancini|Trofie|Carbonara/)).toHaveLength(
      allItems.length,
    );
    expect(input).toHaveFocus();
    expect(screen.getByText('Search cleared')).toBeInTheDocument();
  });

  it('AC5: with no category selected, searches every category', async () => {
    await renderMenu();
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    type('BASIL');
    await waitFor(() => expect(screen.queryByText('Carbonara')).not.toBeInTheDocument());
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(1);
    expect(screen.getByText('Trofie al pesto')).toBeInTheDocument();
  });

  it('shows skeleton placeholders while loading', () => {
    stubMenuFetch();
    const { container } = render(<MenuView />);
    expect(container.querySelector('[aria-busy="true"] .skeleton')).not.toBeNull();
  });

  it('keeps the term on a failed search and Try again re-fetches it', async () => {
    const fetchMock = await renderMenu();
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    type('basil');
    expect(await screen.findByText("We couldn't search the menu")).toBeInTheDocument();
    expect(screen.getByLabelText('Search the menu')).toHaveValue('basil');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Trofie al pesto')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls.at(-1)![0])).toContain('q=basil');
  });
});
