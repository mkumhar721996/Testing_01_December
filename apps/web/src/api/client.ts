import { navigate } from '../routes';

export class ApiError extends Error {
  status: number;
  code: string | null;
  fields: Record<string, string>;

  constructor(status: number, code: string | null, fields: Record<string, string>) {
    super(code ?? `HTTP ${status}`);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type Init = { method?: string; body?: unknown };

export async function apiFetch<T = unknown>(path: string, init: Init = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return data as T;

  const detail = data?.detail;
  const code: string | null = detail && !Array.isArray(detail) ? (detail.code ?? null) : null;
  const fields: Record<string, string> = {};
  if (Array.isArray(detail)) {
    for (const item of detail) {
      const field = item.loc?.[item.loc.length - 1];
      if (typeof field === 'string') fields[field] = item.msg;
    }
  }
  if (response.status === 401 && code === 'session_expired') {
    navigate('/sign-in?reason=expired');
  }
  throw new ApiError(response.status, code, fields);
}
