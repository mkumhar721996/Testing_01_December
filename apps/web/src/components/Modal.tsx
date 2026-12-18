import { useEffect, useRef, type ReactNode, type RefObject } from 'react';

const FOCUSABLE = 'input, select, textarea, button:not([disabled]), [href]';

/** Moves focus into the dialog, closes on Escape and restores focus on unmount. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [ref]);
}

interface ModalProps {
  title: string;
  titleId: string;
  describedBy?: string;
  alert?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ title, titleId, describedBy, alert, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div
        ref={ref}
        className="modal"
        role={alert ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </>
  );
}
