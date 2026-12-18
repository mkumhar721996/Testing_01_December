export type MenuCategory = { id: number; name: string };
export type MenuItem = {
  id: number;
  category_id: number;
  name: string;
  description: string;
};
export type CategoryFilter = number | 'all';

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json() as Promise<T>;
}

export async function fetchCategories(): Promise<MenuCategory[]> {
  return (await getJson<{ categories: MenuCategory[] }>('/api/menu/categories')).categories;
}

/** Lists menu items; the Web API applies the category and search term (name or description). */
export async function fetchMenuItems(category: CategoryFilter, q: string): Promise<MenuItem[]> {
  const params = new URLSearchParams();
  if (category !== 'all') params.set('category', String(category));
  if (q.trim()) params.set('q', q.trim());
  return (await getJson<{ items: MenuItem[] }>(`/api/menu/items?${params}`)).items;
}
