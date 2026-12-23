export type User = { id: string; name: string; email: string };
export type Member = User & { created_at: string; status: 'Active' | 'Invited' };
export type Run = { id: string };

export class ApiError extends Error {
  constructor(public status: number) {
    super(`Request failed with ${status}`);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const signIn = (email: string, password: string) =>
  request<User>('POST', '/api/auth/sign-in', { email, password });
export const signOut = () => request<void>('POST', '/api/auth/sign-out');
export const me = () => request<User>('GET', '/api/auth/me');
export const listMembers = () => request<Member[]>('GET', '/api/members');
export const createMember = (name: string, email: string) =>
  request<Member>('POST', '/api/members', { name, email });
export const listRuns = () => request<Run[]>('GET', '/api/runs');
export const setPassword = (token: string, password: string) =>
  request<void>('POST', '/api/auth/set-password', { token, password });
