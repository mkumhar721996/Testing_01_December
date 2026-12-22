import { useEffect } from 'react';
import styles from './Toast.module.css';

type ToastProps = { message: string; onDone: () => void };

// Always rendered so the role="status" region exists before a message arrives.
export default function Toast({ message, onDone }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDone, 3000);
    return () => clearTimeout(timer);
  }, [message, onDone]);

  return (
    <div className={styles.toast} role="status" hidden={!message}>
      <span>{message}</span>
    </div>
  );
}
