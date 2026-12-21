import { cartCount, cartReducer, cartTotalCents, formatMoney } from './cartReducer';

const pizza = { id: 'p', name: 'Pepperoni Pizza', description: '', priceCents: 1350 };
const empty = { lines: [] };

describe('cartReducer', () => {
  it('adds an item to an empty cart (AC5)', () => {
    const s = cartReducer(empty, { type: 'add', item: pizza });
    expect(s.lines).toEqual([{ itemId: 'p', name: 'Pepperoni Pizza', priceCents: 1350, quantity: 1 }]);
  });

  it('count goes N to N+1 and total T to T+P (AC1, AC2)', () => {
    const s1 = cartReducer(empty, { type: 'add', item: pizza });
    const s2 = cartReducer(s1, { type: 'add', item: pizza });
    expect(cartCount(s2)).toBe(cartCount(s1) + 1);
    expect(cartTotalCents(s2)).toBe(cartTotalCents(s1) + 1350);
  });

  it('clears the cart', () => {
    const s = cartReducer(cartReducer(empty, { type: 'add', item: pizza }), { type: 'clear' });
    expect(s.lines).toEqual([]);
  });

  it('formats cents as dollars', () => {
    expect(formatMoney(1350)).toBe('$13.50');
    expect(formatMoney(0)).toBe('$0.00');
  });
});
