import { Modal } from '../components/Modal';
import styles from './StaffMenu.module.css';

/** Confirmation for a destructive action; without `confirmLabel` it only informs (Close). */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onClose,
}: {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} titleId="dlg-title" describedBy="dlg-body" alert onClose={onClose}>
      <p id="dlg-body" className="text-muted">
        {body}
      </p>
      <div className={styles['modal-foot']}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {confirmLabel ? cancelLabel : 'Close'}
        </button>
        {confirmLabel && (
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        )}
      </div>
    </Modal>
  );
}
