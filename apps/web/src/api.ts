export type Role = 'customer' | 'admin';
export type User = { email: string; role: Role };
export type AccountStatus = 'active' | 'invitation_sent';
export type Account = {
  id: number;
  email: string;
  role: Role;
  status: AccountStatus;
  created_at: string;
};
export type CreatedAccount = Account & { email_sent: boolean };

export type Result<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'refused'; message: string }
  | { kind: 'locked'; message: string }
  | { kind: 'forbidden' }
  | { kind: 'unauthenticated' }
  | { kind: 'invalid'; detail: string }
  | { kind: 'error' };

const BASE = '/api';

async function call<T>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { kind: 'error' };
  }
  const payload: unknown = await response.json().catch(() => null);
  const detail =
    payload && typeof payload === 'object' && 'detail' in payload
      ? (payload as { detail: unknown }).detail
      : undefined;
  const message = typeof detail === 'string' ? detail : '';
  if (response.ok) return { kind: 'ok', data: payload as T };
  switch (response.status) {
    case 400:
    case 404:
    case 409:
    case 410:
      return { kind: 'refused', message };
    case 401:
      return path === '/auth/signin'
        ? { kind: 'refused', message }
        : { kind: 'unauthenticated' };
    case 403:
      return { kind: 'forbidden' };
    case 422:
      return { kind: 'invalid', detail: message };
    case 429:
      return { kind: 'locked', message };
    default:
      return { kind: 'error' };
  }
}

export const signUp = (email: string, password: string) =>
  call<User>('POST', '/auth/signup', { email, password });
export const signIn = (email: string, password: string) =>
  call<User>('POST', '/auth/signin', { email, password });
export const signOut = () => call<null>('POST', '/auth/signout');
export const me = () => call<User>('GET', '/auth/me');
export const getFirstPasswordLink = (token: string) =>
  call<{ email: string }>('GET', `/auth/first-password/${encodeURIComponent(token)}`);
export const setFirstPassword = (token: string, password: string) =>
  call<{ status: string }>('POST', '/auth/first-password', { token, password });
export const listAccounts = () => call<Account[]>('GET', '/admin/accounts');
export const createAdminAccount = (email: string) =>
  call<CreatedAccount>('POST', '/admin/accounts', { email });
export const resendLink = (id: number) =>
  call<CreatedAccount>('POST', `/admin/accounts/${id}/resend`);
