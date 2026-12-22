import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

type Reply = { status: number; body?: unknown };

/** Mock fetch: handlers map "METHOD /path" to a reply. */
export function mockApi(handlers: Record<string, Reply>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const reply = handlers[key];
    if (!reply) throw new Error(`Unmocked request: ${key}`);
    return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? {}), {
      status: reply.status,
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function typeInto(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

export function press(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}
