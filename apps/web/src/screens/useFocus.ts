import { useEffect, useRef } from 'react';

/** Moves focus to the returned element whenever `trigger` becomes truthy (after a result). */
export function useFocus<T extends HTMLElement>(trigger: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (trigger) ref.current?.focus();
  }, [trigger]);
  return ref;
}
