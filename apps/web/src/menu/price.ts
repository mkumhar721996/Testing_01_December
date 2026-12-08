import type { ItemDetail } from './types';

// A size's price replaces the base price; add-ons add to it. Removals never change the price,
// so they are not an input.
export function computeTotalCents(
  item: ItemDetail,
  sizeId: number | null,
  addonIds: number[],
): number {
  const size = item.sizes.find((s) => s.id === sizeId);
  const base = size ? size.price_cents : item.base_price_cents;
  const addons = item.addons
    .filter((a) => addonIds.includes(a.id))
    .reduce((sum, a) => sum + a.price_cents, 0);
  return base + addons;
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}
