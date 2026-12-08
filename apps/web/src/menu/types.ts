export interface MenuItem {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  photo_url: string | null;
  available: boolean;
}

export interface MenuCategory {
  id: number;
  name: string;
  items: MenuItem[];
}

export interface Menu {
  currency: string;
  categories: MenuCategory[];
}
