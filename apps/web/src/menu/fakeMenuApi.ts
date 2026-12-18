import { vi } from 'vitest';

export const categories = [
  { id: 1, name: 'Starters' },
  { id: 2, name: 'Pizzas' },
  { id: 3, name: 'Pasta' },
];

export const allItems = [
  { id: 1, category_id: 1, name: 'Tomato bruschetta', description: 'Sourdough, basil, olive oil.' },
  { id: 2, category_id: 1, name: 'Arancini', description: 'Risotto balls.' },
  { id: 3, category_id: 2, name: 'Margherita pizza', description: 'Tomato, fior di latte, basil.' },
  { id: 4, category_id: 2, name: 'Funghi pizza', description: 'Mushrooms, mozzarella.' },
  { id: 5, category_id: 3, name: 'Trofie al pesto', description: 'Basil pesto, green beans.' },
  { id: 6, category_id: 3, name: 'Carbonara', description: 'Egg yolk, pecorino.' },
];

/** Stubs global fetch with an in-memory menu that applies `category` and `q` like the API. */
export function stubMenuFetch() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/menu/categories') {
      return Response.json({ categories });
    }
    const category = url.searchParams.get('category');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const items = allItems.filter(
      (i) =>
        (!category || i.category_id === Number(category)) &&
        (!q || `${i.name} ${i.description}`.toLowerCase().includes(q)),
    );
    return Response.json({ items });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
