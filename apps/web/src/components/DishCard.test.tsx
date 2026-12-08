import { render, screen } from '@testing-library/react';
import DishCard from './DishCard';
import type { MenuSearchResult } from '../api/menuSearch';

const dish: MenuSearchResult = {
  id: 1,
  name: 'Chicken Caesar Salad',
  description: 'Grilled chicken, romaine and parmesan.',
  price_cents: 1250,
  photo_url: '/photos/caesar.jpg',
  available: true,
  category: 'Starters',
  matched_in: 'name',
};

function renderCard(overrides: Partial<MenuSearchResult> = {}, term = 'caesar') {
  render(
    <ul>
      <DishCard dish={{ ...dish, ...overrides }} term={term} />
    </ul>,
  );
}

describe('DishCard', () => {
  it('shows price, description and category', () => {
    renderCard();
    expect(screen.getByText('$12.50')).toBeInTheDocument();
    expect(screen.getByText('Grilled chicken, romaine and parmesan.')).toBeInTheDocument();
    expect(screen.getByText('Starters')).toBeInTheDocument();
  });

  it('shows the photo when set', () => {
    renderCard();
    expect(screen.getByRole('img', { name: 'Photo of Chicken Caesar Salad' })).toBeInTheDocument();
  });

  it('shows a placeholder without a photo', () => {
    renderCard({ photo_url: null });
    expect(screen.getByText('No photo yet')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows an available dish with an enabled add button', () => {
    renderCard();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add Chicken Caesar Salad to order' }),
    ).toBeEnabled();
  });

  it('marks an unavailable dish and disables add', () => {
    renderCard({ available: false });
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /unavailable/ })).toBeDisabled();
  });

  it('notes a description-only match', () => {
    renderCard({ matched_in: 'description' }, 'romaine');
    expect(screen.getByText('Starters, matched in description')).toBeInTheDocument();
  });

  it('highlights the matched term', () => {
    renderCard({}, 'AESAR');
    expect(screen.getByText('aesar').tagName).toBe('MARK');
  });
});
