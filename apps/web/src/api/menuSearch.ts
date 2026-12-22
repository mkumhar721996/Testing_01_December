export type MenuSearchResult = {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  photo_url: string | null;
  available: boolean;
  category: string;
  matched_in: 'name' | 'description';
};

export async function searchMenu(term: string, signal?: AbortSignal): Promise<MenuSearchResult[]> {
  const response = await fetch('/menu/search?q=' + encodeURIComponent(term), { signal });
  if (!response.ok) {
    throw new Error(`Menu search failed with status ${response.status}`);
  }
  return (await response.json()) as MenuSearchResult[];
}
