export type ApiResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; lockedUntil?: string };

export type HomeView = { role: string; view: 'employee' | 'manager' | 'admin' };

async function call<T = undefined>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0, code: 'network_error' };
  }
  const text = response.status === 204 ? '' : await response.text();
  const json = text ? JSON.parse(text) : undefined;
  if (response.ok) return { ok: true, data: json as T };
  const detail = json?.detail ?? {};
  return {
    ok: false,
    status: response.status,
    code: typeof detail.code === 'string' ? detail.code : 'error',
    lockedUntil: detail.locked_until,
  };
}

export const signIn = (email: string, password: string) =>
  call<{ role: string }>('/api/auth/sign-in', 'POST', { email, password });

export const signOut = () => call('/api/auth/sign-out', 'POST');

export const me = () => call<{ email: string; role: string }>('/api/auth/me');

export const home = () => call<HomeView>('/api/home');

export const requestReset = (email: string) =>
  call('/api/auth/password-reset/request', 'POST', { email });

export const checkResetToken = (token: string) =>
  call(`/api/auth/password-reset/${encodeURIComponent(token)}`);

export const confirmReset = (token: string, newPassword: string) =>
  call('/api/auth/password-reset/confirm', 'POST', { token, new_password: newPassword });
