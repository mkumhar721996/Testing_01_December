import { afterEach } from 'vitest';
import { ensureCanOrder } from './useOrderGate';
import { mockFetch } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

const here = () => window.location.pathname + window.location.search;

describe('ensureCanOrder', () => {
  it('sends an unverified customer to the verification screen', async () => {
    mockFetch(200, { emailVerified: false });
    expect(await ensureCanOrder()).toBe(false);
    expect(here()).toBe('/verify-email/required');
  });

  it('sends a signed-out customer to sign in', async () => {
    mockFetch(401, { detail: { code: 'not_signed_in' } });
    expect(await ensureCanOrder()).toBe(false);
    expect(here()).toBe('/sign-in?reason=order');
  });

  it('sends an idle customer to sign in with the expired notice', async () => {
    mockFetch(401, { detail: { code: 'session_expired' } });
    expect(await ensureCanOrder()).toBe(false);
    expect(here()).toBe('/sign-in?reason=expired');
  });

  it('lets a verified customer order', async () => {
    mockFetch(200, { emailVerified: true });
    expect(await ensureCanOrder()).toBe(true);
  });
});
