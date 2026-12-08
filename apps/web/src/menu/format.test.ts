import { formatPrice } from './format';

describe('formatPrice', () => {
  it('formats integer cents as currency', () => {
    expect(formatPrice(1150, 'USD')).toBe('$11.50');
    expect(formatPrice(400, 'USD')).toBe('$4.00');
  });
});
