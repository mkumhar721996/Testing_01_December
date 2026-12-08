import type { ItemDetail } from './types';

export class ItemNotFoundError extends Error {
  constructor() {
    super('Item not found');
  }
}

export async function fetchItem(id: number): Promise<ItemDetail> {
  const response = await fetch(`/menu/items/${id}`);
  if (response.status === 404) throw new ItemNotFoundError();
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  return (await response.json()) as ItemDetail;
}
