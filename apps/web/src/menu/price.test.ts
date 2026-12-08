import { computeTotalCents, formatMoney } from './price';
import { margherita } from './fixtures';

describe('computeTotalCents', () => {
  it('uses the base price until a size is chosen', () => {
    expect(computeTotalCents(margherita, null, [])).toBe(1300);
  });

  it('uses the size price', () => {
    expect(computeTotalCents(margherita, 1, [])).toBe(1100);
    expect(computeTotalCents(margherita, 3, [])).toBe(1600);
  });

  it('adds add-on prices', () => {
    expect(computeTotalCents(margherita, 3, [2])).toBe(1900);
    expect(computeTotalCents(margherita, null, [1])).toBe(1500);
  });

  it('takes no removal input, so removals cannot change the total', () => {
    expect(computeTotalCents.length).toBe(3);
  });
});

describe('formatMoney', () => {
  it('formats cents in the currency', () => {
    expect(formatMoney(1300, 'USD')).toBe('$13.00');
  });
});
