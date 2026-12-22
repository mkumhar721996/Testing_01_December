export type OptionKind = 'size' | 'add_on' | 'required_choice';

export interface MenuOption {
  kind: OptionKind;
  label: string;
  price_change: string;
}

export interface MenuItem {
  id: number;
  category_id: number;
  name: string;
  description: string;
  price: string;
  sold_out: boolean;
  options: MenuOption[];
}

export interface StaffItem extends MenuItem {
  hidden: boolean;
}

export interface StaffCategory {
  id: number;
  name: string;
  hidden: boolean;
  item_count: number;
}

export interface StaffMenu {
  categories: StaffCategory[];
  items: StaffItem[];
  total_items: number;
  item_limit: number;
  sample_replaced: boolean;
}

export interface CustomerMenu {
  categories: { id: number; name: string }[];
  items: MenuItem[];
}

export interface ItemInput {
  category_id: number;
  name: string;
  price: string;
  sold_out: boolean;
  hidden: boolean;
  options: MenuOption[];
}

export const PAGE_SIZE = 50;

export class MenuApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`Menu API error ${status} ${code}`);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const code = typeof detail?.code === 'string' ? detail.code : 'request_failed';
    throw new MenuApiError(response.status, response.status === 422 ? 'validation' : code);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

const send = (method: string, path: string, body?: unknown) =>
  request<never>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Loads pages of 50 items until at least `count` items (or all of them) are held. */
export async function fetchStaffMenu(count = PAGE_SIZE): Promise<StaffMenu> {
  let menu: StaffMenu | undefined;
  let received = 0;
  do {
    const offset = menu ? menu.items.length : 0;
    const page = await request<StaffMenu>(`/api/staff/menu?limit=${PAGE_SIZE}&offset=${offset}`);
    received = page.items.length;
    menu = menu ? { ...page, items: [...menu.items, ...page.items] } : page;
  } while (received > 0 && menu.items.length < Math.min(count, menu.total_items));
  return menu;
}

export const createCategory = (name: string) => send('POST', '/api/staff/menu/categories', { name });
export const renameCategory = (id: number, name: string) =>
  send('PATCH', `/api/staff/menu/categories/${id}`, { name });
export const setCategoryHidden = (id: number, hidden: boolean) =>
  send('PATCH', `/api/staff/menu/categories/${id}`, { hidden });
export const deleteCategory = (id: number) => send('DELETE', `/api/staff/menu/categories/${id}`);
export const createItem = (input: ItemInput) => send('POST', '/api/staff/menu/items', input);
export const updateItem = (id: number, input: Partial<ItemInput>) =>
  send('PATCH', `/api/staff/menu/items/${id}`, input);
export const deleteItem = (id: number) => send('DELETE', `/api/staff/menu/items/${id}`);
export const replaceSampleMenu = () => send('POST', '/api/staff/menu/replace-sample');

/** Always refetched on load, so staff changes show on the next visit. */
export async function fetchCustomerMenu(): Promise<CustomerMenu> {
  let menu: CustomerMenu | undefined;
  let total = 0;
  do {
    const offset = menu ? menu.items.length : 0;
    const page = await request<CustomerMenu & { total: number }>(
      `/api/menu?limit=${PAGE_SIZE}&offset=${offset}`,
    );
    total = page.total;
    menu = menu ? { ...page, items: [...menu.items, ...page.items] } : page;
  } while (menu.items.length < total);
  return menu;
}
