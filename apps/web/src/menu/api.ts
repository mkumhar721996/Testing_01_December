import type { Menu } from './types';

export async function fetchMenu(signal?: AbortSignal): Promise<Menu> {
  const response = await fetch('/api/menu', { signal });
  if (!response.ok) {
    throw new Error(`Menu request failed with status ${response.status}`);
  }
  return (await response.json()) as Menu;
}
