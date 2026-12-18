import type { Menu, MenuItem } from '../api/menu';

export const size = {
  id: 1,
  label: 'Size',
  kind: 'single' as const,
  required: true,
  choices: [
    { id: 11, label: 'Small, 9 in', price_delta_cents: 0 },
    { id: 12, label: 'Medium, 12 in', price_delta_cents: 300 },
  ],
};
export const crust = {
  id: 2,
  label: 'Crust',
  kind: 'single' as const,
  required: true,
  choices: [
    { id: 21, label: 'Classic', price_delta_cents: 0 },
    { id: 22, label: 'Gluten-free', price_delta_cents: 250 },
  ],
};
export const addons = {
  id: 3,
  label: 'Add-ons',
  kind: 'multi' as const,
  required: false,
  choices: [{ id: 31, label: 'Black olives', price_delta_cents: 100 }],
};

export const margherita: MenuItem = {
  id: 4,
  name: 'Margherita pizza',
  description: 'Tomato, fior di latte, basil.',
  price_cents: 1200,
  sold_out: false,
  option_groups: [size, crust, addons],
};
export const bruschetta: MenuItem = {
  id: 1,
  name: 'Tomato bruschetta',
  description: 'Grilled sourdough.',
  price_cents: 750,
  sold_out: false,
  option_groups: [],
};
export const garlic: MenuItem = {
  id: 2,
  name: 'Garlic bread',
  description: 'Baked with parsley butter.',
  price_cents: 500,
  sold_out: false,
  option_groups: [],
};
export const arancini: MenuItem = {
  id: 3,
  name: 'Mushroom arancini',
  description: 'Four crisp risotto balls.',
  price_cents: 850,
  sold_out: true,
  option_groups: [],
};

export function sampleMenu(overrides: Partial<Menu> = {}): Menu {
  return {
    version: 'v1',
    categories: [
      { id: 1, name: 'Starters', items: [bruschetta, garlic, arancini] },
      { id: 2, name: 'Pizzas', items: [margherita] },
    ],
    ...overrides,
  };
}
