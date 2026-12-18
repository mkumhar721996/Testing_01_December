import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allItems, stubMenuFetch } from './fakeMenuApi';
import { useMenuSearch } from './useMenuSearch';

afterEach(() => vi.unstubAllGlobals());

describe('useMenuSearch', () => {
  it('clear() resets the term to empty and the category to all, listing the full menu', async () => {
    stubMenuFetch();
    const { result } = renderHook(() => useMenuSearch());
    await waitFor(() => expect(result.current.state).toBe('ready'));

    act(() => {
      result.current.setCategory(2);
      result.current.setTerm('pesto');
    });
    await waitFor(() => expect(result.current.items).toEqual([]));

    act(() => result.current.clear());
    expect(result.current.term).toBe('');
    expect(result.current.category).toBe('all');
    await waitFor(() => expect(result.current.items).toHaveLength(allItems.length));
  });

  it('searches across all categories when none is selected', async () => {
    stubMenuFetch();
    const { result } = renderHook(() => useMenuSearch());
    act(() => result.current.setTerm('BASIL'));
    await waitFor(() => expect(result.current.items).toHaveLength(3));
    expect(new Set(result.current.items.map((i) => i.category_id)).size).toBeGreaterThan(1);
  });

  it('reports an error and retry() re-runs the same term', async () => {
    const fetchMock = stubMenuFetch();
    const { result } = renderHook(() => useMenuSearch());
    await waitFor(() => expect(result.current.state).toBe('ready'));

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    act(() => result.current.setTerm('basil'));
    await waitFor(() => expect(result.current.state).toBe('error'));
    expect(result.current.term).toBe('basil');

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(String(fetchMock.mock.calls.at(-1)![0])).toContain('q=basil');
  });
});
