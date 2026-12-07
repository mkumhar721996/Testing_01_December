import { vi } from 'vitest';
import type { DefectDetail, DefectSummary, Member } from '../api/types';

export const OPTIONS = {
  severities: ['Critical', 'Major', 'Minor', 'Trivial'],
  priorities: ['High', 'Medium', 'Low'],
};

export const MEMBERS: Member[] = [
  { id: 1, name: 'Priya Nair', role: 'member' },
  { id: 2, name: 'Marcus Webb', role: 'manager' },
  { id: 3, name: 'Leila Haddad', role: 'member' },
];

export const summary = (overrides: Partial<DefectSummary> = {}): DefectSummary => ({
  id: 221,
  key: 'DEF-221',
  title: 'Receipt email shows the wrong currency symbol',
  status: 'New',
  severity: 'Minor',
  priority: null,
  reporter: { id: 1, name: 'Priya Nair' },
  assignee: null,
  created_at: '2026-12-06T09:00:00Z',
  ...overrides,
});

export const detail = (overrides: Partial<DefectDetail> = {}): DefectDetail => ({
  ...summary({ id: 7, key: 'DEF-7', title: 'Old', priority: 'Low' }),
  project_id: 1,
  project_name: 'Payments API',
  description: 'It is wrong',
  permissions: { can_edit_text: false, can_triage: false },
  history: [
    {
      at: '2026-11-20T09:00:00Z',
      actor: { id: 1, name: 'Priya Nair' },
      field: 'created',
      text: 'Reported this defect',
    },
  ],
  ...overrides,
});

export type Reply = { status?: number; body: unknown };

// Stubs the global fetch; the handler sees the path (without the /api base) and the request.
export function stubFetch(handler: (path: string, init: RequestInit) => Reply) {
  const mock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const { status = 200, body } = handler(String(url).replace(/^\/api/, ''), init);
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

export const bodiesOf = (mock: ReturnType<typeof stubFetch>, method: string) =>
  mock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([, init]) => JSON.parse(String(init?.body)));
