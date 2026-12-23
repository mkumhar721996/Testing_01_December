export type CategoryChild = { id: number; name: string; product_count: number };
export type CategoryNode = CategoryChild & { children: CategoryChild[] };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const BASE = '/api/categories';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    throw new ApiError(0, 'network', 'The connection dropped.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new ApiError(
      response.status,
      typeof detail?.code === 'string' ? detail.code : 'unknown',
      typeof detail?.message === 'string' ? detail.message : 'Something went wrong.',
    );
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export const listCategories = () => request<CategoryNode[]>(BASE);

export const createCategory = (name: string, parentId?: number) =>
  request<{ id: number; name: string }>(BASE, {
    method: 'POST',
    body: JSON.stringify({ name, parent_id: parentId ?? null }),
  });

export const renameCategory = (id: number, name: string) =>
  request<{ id: number; name: string }>(`${BASE}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });

export const removeCategory = (id: number) => request<void>(`${BASE}/${id}`, { method: 'DELETE' });
