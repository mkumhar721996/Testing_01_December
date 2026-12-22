import type { Profile } from './api/client';

export const profileFixture: Profile = {
  name: 'Priya Raman',
  work_email: 'priya.raman@northwind.example',
  department: 'Finance operations',
  job_title: 'Senior payroll analyst',
  manager: 'Tomasz Wieczorek',
  start_date: '2022-03-14',
  status: 'Active',
  date_of_birth: '1991-08-03',
  phone: '+44 7700 900412',
  address: '18 Alder Row',
  emergency_contact: 'Daniel Raman (spouse), +44 7700 900877',
};

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const PHONE_REQUIRED = 'Enter a phone number. It is required, so nothing was saved.';

const WRONG_CURRENT = 'Current password is incorrect. Your password has not changed.';

/** A stateful stand-in for the Web API's /me routes. */
export function mockApi(options: { loadFails?: boolean; password?: string } = {}) {
  let profile = { ...profileFixture };
  const password = options.password ?? 'Old-password-123';
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (options.loadFails) throw new TypeError('Failed to fetch');
    const method = init?.method ?? 'GET';
    if (url.endsWith('/me/profile') && method === 'GET') return jsonResponse(200, profile);
    if (url.endsWith('/me/profile') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body));
      if (!body.phone.trim()) return jsonResponse(422, { errors: { phone: PHONE_REQUIRED } });
      if (/[a-z]/i.test(body.phone))
        return jsonResponse(422, {
          errors: { phone: 'Enter a valid phone number, for example +44 7700 900412. Nothing was saved.' },
        });
      profile = { ...profile, ...body };
      return jsonResponse(200, profile);
    }
    if (url.endsWith('/me/password')) {
      const body = JSON.parse(String(init?.body));
      if (body.current_password !== password)
        return jsonResponse(422, { errors: { current_password: WRONG_CURRENT } });
      return jsonResponse(204);
    }
    return jsonResponse(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
