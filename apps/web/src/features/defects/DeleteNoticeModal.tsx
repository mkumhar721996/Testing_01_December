import { Modal } from '../../components/Modal';

// Defects are never deleted; this only explains that, and calls no API.
export function DeleteNoticeModal({ projectName, onClose }: { projectName: string; onClose: () => void }) {
  return (
    <Modal title="Defects can’t be deleted" onClose={onClose}>
      <p className="text-muted" style={{ margin: 0 }}>
        This defect stays in {projectName} and can still be opened and searched. When the work is
        finished it is closed, not removed.
      </p>
      <div className="form-actions cluster">
        <button className="btn btn-primary" type="button" onClick={onClose}>
          Back to defect
        </button>
      </div>
    </Modal>
  );
}
