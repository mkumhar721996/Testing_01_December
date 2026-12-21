import type { MenuItem } from './menuItems';

export function filterMenu(items: MenuItem[], query: string): MenuItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(q));
}
