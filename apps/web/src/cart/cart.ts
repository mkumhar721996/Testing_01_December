import type { MenuItem, OptionGroup } from '../api/menu';

export type CartState = { count: number; totalCents: number };
export type CartAction = { type: 'add'; unitPriceCents: number };
/** Chosen choice ids per option group id. */
export type Selections = Record<number, number[] | undefined>;

export function cartReducer(state: CartState, action: CartAction): CartState {
  return { count: state.count + 1, totalCents: state.totalCents + action.unitPriceCents };
}

export function unitPriceCents(item: MenuItem, selectedChoiceIds: number[]): number {
  const chosen = new Set(selectedChoiceIds);
  return item.option_groups
    .flatMap((g) => g.choices)
    .reduce((sum, c) => (chosen.has(c.id) ? sum + c.price_delta_cents : sum), item.price_cents);
}

export function missingRequired(item: MenuItem, selections: Selections): OptionGroup[] {
  return item.option_groups.filter((g) => g.required && !selections[g.id]?.length);
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatMoney(cents: number): string {
  return usd.format(cents / 100);
}
