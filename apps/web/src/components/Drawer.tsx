import { useRef, type ReactNode } from 'react';
import { useDialogFocus } from './Modal';

interface DrawerProps {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}

export function Drawer({ titleId, onClose, children }: DrawerProps) {
  const ref = useRef<HTMLElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside
        ref={ref}
        className="drawer is-open"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {children}
      </aside>
    </>
  );
}
