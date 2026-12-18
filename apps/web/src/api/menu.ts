export type Choice = { id: number; label: string; price_delta_cents: number };
export type OptionGroup = {
  id: number;
  label: string;
  kind: 'single' | 'multi';
  required: boolean;
  choices: Choice[];
};
export type MenuItem = {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  sold_out: boolean;
  option_groups: OptionGroup[];
};
export type Category = { id: number; name: string; items: MenuItem[] };
export type MenuPage = {
  version: string;
  total_items: number;
  next_offset: number | null;
  categories: Category[];
};
export type Menu = { version: string; categories: Category[] };

const PAGE_SIZE = 50;
const MAX_RESTARTS = 3;

export async function fetchMenuPage(offset: number, signal?: AbortSignal): Promise<MenuPage> {
  // Default cache mode: the browser revalidates by ETag and reuses the body on a 304.
  const res = await fetch(`/menu?limit=${PAGE_SIZE}&offset=${offset}`, { signal });
  if (!res.ok) throw new Error(`Menu request failed: ${res.status}`);
  return res.json();
}

function merge(pages: MenuPage[]): Category[] {
  const byId = new Map<number, Category>();
  for (const page of pages) {
    for (const cat of page.categories) {
      const known = byId.get(cat.id);
      if (known) known.items.push(...cat.items);
      else byId.set(cat.id, { ...cat, items: [...cat.items] });
    }
  }
  return [...byId.values()];
}

/** Loads all pages in turn; restarts when the menu changed between pages. */
export async function fetchMenu(signal?: AbortSignal): Promise<Menu> {
  let pages: MenuPage[] = [];
  for (let restarts = 0; ; restarts++) {
    pages = [];
    let offset: number | null = 0;
    let changed = false;
    while (offset !== null) {
      const page: MenuPage = await fetchMenuPage(offset, signal);
      if (pages.length && page.version !== pages[0].version) {
        changed = true;
        break;
      }
      pages.push(page);
      offset = page.next_offset;
    }
    if (!changed) break;
    if (restarts === MAX_RESTARTS) throw new Error('Menu kept changing while loading');
  }
  return { version: pages[0].version, categories: merge(pages) };
}
