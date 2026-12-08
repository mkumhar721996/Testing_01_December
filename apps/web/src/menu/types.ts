export type Size = { id: number; name: string; price_cents: number };
export type Addon = { id: number; name: string; price_cents: number };
export type Removal = { id: number; name: string };

export type ItemDetail = {
  id: number;
  name: string;
  category: string;
  description: string;
  photo_url: string | null;
  base_price_cents: number;
  currency: string;
  available: boolean;
  sizes: Size[];
  addons: Addon[];
  removals: Removal[];
};
