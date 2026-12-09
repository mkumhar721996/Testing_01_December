import { afterEach } from 'vitest';
import { apiFetch, ApiError } from './client';
import { mockFetch } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

describe('apiFetch', () => {
  it('sends a session_expired response to the Sign in screen', async () => {
    mockFetch(401, { detail: { code: 'session_expired' } });
    await expect(apiFetch('/api/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(window.location.pathname + window.location.search).toBe('/sign-in?reason=expired');
  });

  it('maps 422 validation errors to fields', async () => {
    mockFetch(422, { detail: [{ loc: ['body', 'email'], msg: 'bad' }] });
    await expect(apiFetch('/x', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 422,
      fields: { email: 'bad' },
    });
  });
});
