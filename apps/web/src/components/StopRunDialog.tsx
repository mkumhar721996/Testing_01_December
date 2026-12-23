import { useEffect, useRef, type KeyboardEvent } from 'react';

interface Props {
  runKey: string;
  pending: boolean;
  failed: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function StopRunDialog({ runKey, pending, failed, onConfirm, onClose }: Props) {
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => keepRef.current?.focus(), []);

  const close = () => {
    if (!pending) onClose();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  return (
    <>
      <div className="backdrop" onClick={close} />
      <div
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stop-title"
        aria-describedby="stop-desc"
        onKeyDown={onKeyDown}
      >
        <div className="stack">
          <h3 id="stop-title">{`Stop run ${runKey}?`}</h3>
          <p id="stop-desc" className="muted">
            The run ends now. Tests that have not started will not run, and you can't resume it.
            Tests already done keep their outcomes.
          </p>
          {failed && (
            <div className="alert alert-danger" role="alert">
              We couldn't stop this run. Try again.
            </div>
          )}
          <div className="cluster">
            <button ref={keepRef} className="btn btn-secondary" type="button" onClick={close}>
              Keep running
            </button>
            <button
              className="btn btn-danger btn-lg"
              type="button"
              disabled={pending}
              onClick={onConfirm}
            >
              {pending ? 'Stopping…' : 'Stop run'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
