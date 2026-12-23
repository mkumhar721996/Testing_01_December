import { vi } from 'vitest';

type Reply = { status: number; body?: unknown };
type Routes = Record<string, Reply | (() => Reply)>;

export const USER = { id: '1', name: 'Priya Raman', email: 'priya@example.com' };

/** Stub fetch with replies keyed by "METHOD /path"; unknown routes fail the test loudly. */
export function mockFetch(routes: Routes) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const route = routes[key];
    if (!route) throw new Error(`Unmocked request: ${key}`);
    const { status, body } = typeof route === 'function' ? route() : route;
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export function calls(fn: ReturnType<typeof mockFetch>, key: string) {
  return fn.mock.calls.filter(([url, init]) => `${init?.method ?? 'GET'} ${url}` === key);
}
