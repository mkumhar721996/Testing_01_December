import { formatMoney, formatPriceChange, priceChangeError, priceError } from './money';

describe('priceError', () => {
  it('refuses 0 (AC20)', () => {
    expect(priceError('0')).toBe('Price must be greater than 0.00. The lowest price is 0.01.');
  });
  it('refuses a negative price (AC21)', () => {
    expect(priceError('-1.00')).toBe('Price must be greater than 0.00. The lowest price is 0.01.');
  });
  it('refuses three decimal places (AC22)', () => {
    expect(priceError('4.995')).toBe('Use up to 2 decimal places, for example 4.99.');
  });
  it('accepts 0.01 (AC23)', () => {
    expect(priceError('0.01')).toBe('');
  });
  it('asks for a price when empty or not a number', () => {
    expect(priceError('  ')).toBe('Enter a price, for example 12.50.');
    expect(priceError('abc')).toBe('Enter the price as a number, for example 12.50.');
  });
});

describe('price change', () => {
  it('accepts signed values with up to 2 decimals and refuses others', () => {
    expect(priceChangeError('+1.50')).toBe('');
    expect(priceChangeError('')).toBe('');
    expect(priceChangeError('1.555')).not.toBe('');
  });
  it('formats the sign, and "No price change" for zero (AC7)', () => {
    expect(formatPriceChange('1.50')).toBe('+$1.50');
    expect(formatPriceChange('-1.00')).toBe('-$1.00');
    expect(formatPriceChange('0.00')).toBe('No price change');
  });
});

describe('formatMoney', () => {
  it('formats a decimal string as US dollars', () => {
    expect(formatMoney('12.5')).toBe('$12.50');
  });
});
