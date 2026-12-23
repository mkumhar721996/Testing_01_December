import { vi } from 'vitest';

export type Reply = { status: number; body?: unknown };

/** Replace fetch with a mock answering each call with the next reply (or a function of the URL). */
export function mockFetch(...replies: (Reply | ((url: string) => Reply))[]) {
  const queue = [...replies];
  const fn = vi.fn(async (url: string, _init?: RequestInit) => {
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    const { status, body } = typeof next === 'function' ? next(url) : next;
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}
