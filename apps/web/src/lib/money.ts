// Money travels as decimal strings; the rules below mirror the API's validation.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatMoney(value: string): string {
  return usd.format(Number(value));
}

export function formatPriceChange(value: string): string {
  const n = Number(value);
  if (n === 0) return 'No price change';
  return `${n > 0 ? '+' : '-'}${formatMoney(String(Math.abs(n)))}`;
}

export function priceError(input: string): string {
  const s = input.trim();
  if (!s) return 'Enter a price, for example 12.50.';
  if (!/^-?\d+(\.\d+)?$/.test(s)) return 'Enter the price as a number, for example 12.50.';
  if (/\.\d{3,}$/.test(s)) return 'Use up to 2 decimal places, for example 4.99.';
  if (Number(s) <= 0) return 'Price must be greater than 0.00. The lowest price is 0.01.';
  return '';
}

export function priceChangeError(input: string): string {
  const s = input.trim();
  if (!s) return '';
  return /^[+-]?\d+(\.\d{1,2})?$/.test(s)
    ? ''
    : 'Use a price change like +1.50, -1.00 or 0, with up to 2 decimal places.';
}
