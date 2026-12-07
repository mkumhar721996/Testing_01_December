import { useCallback, useEffect, useState, type ReactNode } from 'react';

const TOAST_MS = 4000;

export function Toast({ message }: { message: string | null }) {
  return (
    <div className="toast" role="status" hidden={!message}>
      <span>{message}</span>
    </div>
  );
}

// Returns the toast element to render and a function that shows a message for a few seconds.
export function useToast(): [ReactNode, (message: string) => void] {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback((next: string) => setMessage(next), []);
  return [<Toast key="toast" message={message} />, show];
}
