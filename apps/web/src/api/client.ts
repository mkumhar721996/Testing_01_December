export type Profile = {
  name: string;
  work_email: string;
  department: string;
  job_title: string;
  manager: string | null;
  start_date: string;
  status: string;
  date_of_birth: string;
  phone: string;
  address: string;
  emergency_contact: string;
};

export type ContactValues = Pick<Profile, 'phone' | 'address' | 'emergency_contact'>;

export type Result<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string> };

const BASE = '/api';

// 422 carries per-field messages; anything else that is not OK (or a network failure) throws.
async function send<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  const response = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  });
  if (response.status === 422) {
    const body = await response.json().catch(() => ({}));
    if (body.errors) return { ok: false, errors: body.errors };
  }
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  const data = response.status === 204 ? undefined : await response.json();
  return { ok: true, data: data as T };
}

export async function getProfile(): Promise<Profile> {
  const result = await send<Profile>('/me/profile');
  if (!result.ok) throw new Error('Profile could not be loaded');
  return result.data;
}

export function updateProfile(values: ContactValues) {
  return send<Profile>('/me/profile', { method: 'PATCH', body: JSON.stringify(values) });
}

export function changePassword(current: string, next: string) {
  return send<void>('/me/password', {
    method: 'POST',
    body: JSON.stringify({ current_password: current, new_password: next }),
  });
}
