import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePolling } from './usePolling';

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('usePolling', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    setHidden(false);
    vi.useRealTimers();
  });

  it('calls immediately and repeats every interval', async () => {
    const fetcher = vi.fn().mockResolvedValue(1);
    renderHook(() => usePolling(fetcher, { intervalMs: 1000, keepGoing: () => true }));
    await act(async () => {});
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('pauses while the tab is hidden', async () => {
    const fetcher = vi.fn().mockResolvedValue(1);
    renderHook(() => usePolling(fetcher, { intervalMs: 1000, keepGoing: () => true }));
    await act(async () => {});
    act(() => setHidden(true));
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => setHidden(false));
    expect(fetcher.mock.calls.length).toBeGreaterThan(1);
  });

  it('stops when keepGoing returns false', async () => {
    const fetcher = vi.fn().mockResolvedValue('done');
    renderHook(() => usePolling(fetcher, { intervalMs: 1000, keepGoing: () => false }));
    await act(async () => {});
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolve: (v: number) => void = () => {};
    const fetcher = vi.fn(() => new Promise<number>((r) => (resolve = r)));
    const { result, unmount } = renderHook(() =>
      usePolling(fetcher, { intervalMs: 1000, keepGoing: () => true }),
    );
    unmount();
    await act(async () => resolve(7));
    expect(result.current.data).toBeUndefined();
    await vi.advanceTimersByTimeAsync(3000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('keeps the last data when a refresh fails', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(1).mockRejectedValue(new Error('down'));
    const { result } = renderHook(() =>
      usePolling(fetcher, { intervalMs: 1000, keepGoing: () => true }),
    );
    await act(async () => {});
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.data).toBe(1);
    expect(result.current.error?.message).toBe('down');
  });
});
