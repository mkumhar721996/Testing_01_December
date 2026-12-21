import type { MenuItem } from '../menu/menuItems';

export type CartLine = { itemId: string; name: string; priceCents: number; quantity: number };
export type CartState = { lines: CartLine[] };
export type CartAction = { type: 'add'; item: MenuItem } | { type: 'clear' };

export const emptyCart: CartState = { lines: [] };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const { item } = action;
      const exists = state.lines.some((l) => l.itemId === item.id);
      if (!exists) {
        return {
          lines: [...state.lines, { itemId: item.id, name: item.name, priceCents: item.priceCents, quantity: 1 }],
        };
      }
      return {
        lines: state.lines.map((l) => (l.itemId === item.id ? { ...l, quantity: l.quantity + 1 } : l)),
      };
    }
    case 'clear':
      return emptyCart;
  }
}

export const cartCount = (state: CartState) => state.lines.reduce((n, l) => n + l.quantity, 0);

export const cartTotalCents = (state: CartState) =>
  state.lines.reduce((t, l) => t + l.priceCents * l.quantity, 0);

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatMoney = (cents: number) => money.format(cents / 100);
