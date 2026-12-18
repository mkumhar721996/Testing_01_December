import { cartReducer, formatMoney, missingRequired, unitPriceCents } from './cart';
import { margherita } from '../test/fixtures';

describe('cart', () => {
  it('adds one item and its price', () => {
    expect(
      cartReducer({ count: 2, totalCents: 10000 }, { type: 'add', unitPriceCents: 750 }),
    ).toEqual({
      count: 3,
      totalCents: 10750,
    });
  });

  it('prices an item with its chosen options', () => {
    expect(unitPriceCents(margherita, [12, 22])).toBe(1200 + 300 + 250);
    expect(unitPriceCents(margherita, [])).toBe(1200);
  });

  it('lists required groups with no choice', () => {
    expect(missingRequired(margherita, { 1: undefined, 2: [21] }).map((g) => g.label)).toEqual([
      'Size',
    ]);
    expect(missingRequired(margherita, { 1: [11], 2: [21] })).toEqual([]);
  });

  it('formats cents as USD', () => {
    expect(formatMoney(10500)).toBe('$105.00');
  });
});
