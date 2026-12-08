import type { ItemDetail } from './types';

export const margherita: ItemDetail = {
  id: 1,
  name: 'Margherita pizza',
  category: 'Pizza',
  description: 'San Marzano tomato, fresh mozzarella and basil.',
  photo_url: '/photos/margherita.jpg',
  base_price_cents: 1300,
  currency: 'USD',
  available: true,
  sizes: [
    { id: 1, name: 'Small', price_cents: 1100 },
    { id: 2, name: 'Medium', price_cents: 1300 },
    { id: 3, name: 'Large', price_cents: 1600 },
  ],
  addons: [
    { id: 1, name: 'Extra mozzarella', price_cents: 200 },
    { id: 2, name: 'Spicy salami', price_cents: 300 },
    { id: 3, name: 'Roasted peppers', price_cents: 150 },
  ],
  removals: [
    { id: 1, name: 'No basil' },
    { id: 2, name: 'No olive oil' },
  ],
};

export const soldOutRagu: ItemDetail = {
  id: 2,
  name: 'Slow-braised beef ragu',
  category: 'Pasta',
  description: 'Beef braised for six hours.',
  photo_url: null,
  base_price_cents: 1750,
  currency: 'USD',
  available: false,
  sizes: [
    { id: 4, name: 'Regular', price_cents: 1750 },
    { id: 5, name: 'Large', price_cents: 2100 },
  ],
  addons: [{ id: 4, name: 'Shaved parmesan', price_cents: 200 }],
  removals: [{ id: 3, name: 'No parsley' }],
};
