import { fetchMenu, type MenuItem, type MenuPage } from './menu';

function items(from: number, n: number): MenuItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: from + i,
    name: `Item ${from + i}`,
    description: '',
    price_cents: 100,
    sold_out: false,
    option_groups: [],
  }));
}

function page(version: string, cats: MenuPage['categories'], next: number | null): MenuPage {
  return { version, total_items: 120, next_offset: next, categories: cats };
}

function respond(p: MenuPage): Response {
  return new Response(JSON.stringify(p), { status: 200 });
}

describe('fetchMenu', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads every page and merges a category spanning pages', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        respond(page('v', [{ id: 1, name: 'Pizzas', items: items(0, 50) }], 50)),
      )
      .mockResolvedValueOnce(
        respond(page('v', [{ id: 1, name: 'Pizzas', items: items(50, 50) }], 100)),
      )
      .mockResolvedValueOnce(
        respond(
          page(
            'v',
            [
              { id: 1, name: 'Pizzas', items: items(100, 10) },
              { id: 2, name: 'Drinks', items: items(110, 10) },
            ],
            null,
          ),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const menu = await fetchMenu();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/menu?limit=50&offset=0',
      '/menu?limit=50&offset=50',
      '/menu?limit=50&offset=100',
    ]);
    expect(menu.categories.find((c) => c.id === 1)!.items).toHaveLength(110);
    expect(menu.categories.map((c) => c.name)).toEqual(['Pizzas', 'Drinks']);
  });

  it('restarts from offset 0 when the version changes between pages', async () => {
    const cat = (n: number, from: number) => [{ id: 1, name: 'Pizzas', items: items(from, n) }];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respond(page('a', cat(50, 0), 50)))
      .mockResolvedValueOnce(respond(page('b', cat(50, 50), null)))
      .mockResolvedValueOnce(respond(page('b', cat(50, 0), null)));
    vi.stubGlobal('fetch', fetchMock);
    const menu = await fetchMenu();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/menu?limit=50&offset=0',
      '/menu?limit=50&offset=50',
      '/menu?limit=50&offset=0',
    ]);
    expect(menu.version).toBe('b');
  });

  it('throws when the menu keeps changing past the restart limit', async () => {
    const cat = [{ id: 1, name: 'Pizzas', items: items(0, 50) }];
    let n = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        const first = url.endsWith('offset=0');
        return respond(page(first ? `v${n++}` : `v${n}x`, cat, first ? 50 : null));
      }),
    );
    await expect(fetchMenu()).rejects.toThrow(/kept changing/);
  });

  it('throws on a non-2xx response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no', { status: 500 })));
    await expect(fetchMenu()).rejects.toThrow();
  });
});
