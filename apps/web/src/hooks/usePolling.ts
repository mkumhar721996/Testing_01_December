import { useCallback, useEffect, useRef, useState } from 'react';

export const POLL_INTERVAL_MS = 3000;

type Options<T> = { intervalMs: number; keepGoing: (data: T) => boolean };

/**
 * Fetches immediately, then again every `intervalMs` while `keepGoing(data)` is true.
 * Pauses while the tab is hidden, ignores stale responses and clears its timer on unmount.
 * After a first success a failed refresh keeps the last data and only sets `error`.
 */
export function usePolling<T>(fetcher: () => Promise<T>, opts: Options<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error>();
  const [loading, setLoading] = useState(true);
  const latest = useRef({ fetcher, opts });
  latest.current = { fetcher, opts };
  const control = useRef<{ load: () => void }>({ load: () => {} });

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: { value: T } | undefined;

    const schedule = () => {
      clearTimeout(timer);
      if (!active || document.hidden || !last) return;
      const { intervalMs, keepGoing } = latest.current.opts;
      if (keepGoing(last.value)) timer = setTimeout(load, intervalMs);
    };

    const load = () => {
      clearTimeout(timer);
      const id = ++requestId;
      latest.current.fetcher().then(
        (value) => {
          if (!active || id !== requestId) return;
          last = { value };
          setData(value);
          setError(undefined);
          setLoading(false);
          schedule();
        },
        (e: unknown) => {
          if (!active || id !== requestId) return;
          setError(e instanceof Error ? e : new Error(String(e)));
          setLoading(false);
          schedule();
        },
      );
    };

    const onVisibility = () => {
      if (document.hidden) clearTimeout(timer);
      else if (last ? latest.current.opts.keepGoing(last.value) : false) load();
    };

    control.current.load = () => {
      if (!last) {
        setLoading(true);
        setError(undefined);
      }
      load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const refresh = useCallback(() => control.current.load(), []);
  return { data, error, loading, refresh };
}
