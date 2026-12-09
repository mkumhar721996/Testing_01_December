import { vi } from 'vitest';

export function mockFetch(status: number, body?: unknown) {
  const fn = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body ?? {},
  }));
  vi.stubGlobal('fetch', fn);
  return fn;
}
