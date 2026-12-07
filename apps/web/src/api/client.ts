import type {
  CreateDefectInput,
  DefectDetail,
  DefectList,
  DefectOptions,
  ListParams,
  Member,
  PatchDefectInput,
  Project,
} from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

// Temporary stand-in for sign-in: the API reads the caller from X-User-Id until the Access epic lands.
export function getCurrentUserId(): number | null {
  const id = localStorage.getItem('userId') ?? import.meta.env.VITE_DEV_USER_ID;
  return id ? Number(id) : null;
}

function errorDetail(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? '').join(' ');
  return 'Request failed';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const userId = getCurrentUserId();
  if (userId !== null) headers['X-User-Id'] = String(userId);
  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, errorDetail(body));
  return body as T;
}

export function listDefects(projectId: number, params: ListParams = {}): Promise<DefectList> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const suffix = query.size ? `?${query}` : '';
  return request(`/projects/${projectId}/defects${suffix}`);
}

export const getDefect = (id: number) => request<DefectDetail>(`/defects/${id}`);

export const createDefect = (projectId: number, input: CreateDefectInput) =>
  request<DefectDetail>(`/projects/${projectId}/defects`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const patchDefect = (id: number, input: PatchDefectInput) =>
  request<DefectDetail>(`/defects/${id}`, { method: 'PATCH', body: JSON.stringify(input) });

export const getProjects = () => request<Project[]>('/projects');

export const getMembers = (projectId: number) =>
  request<Member[]>(`/projects/${projectId}/members`);

export const getDefectOptions = () => request<DefectOptions>('/meta/defect-options');
