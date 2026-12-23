import { useEffect, useRef } from 'react';
import type { FormEvent } from 'react';

export type Draft = { name: string; email: string };

type Props = {
  draft: Draft;
  pending: boolean;
  onChange: (draft: Draft) => void;
  onSubmit: () => void;
  onClose: () => void;
};

export default function CreateMemberModal({ draft, pending, onChange, onSubmit, onClose }: Props) {
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    nameRef.current?.focus();
    return () => opener?.focus();
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-title"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <form className="stack" noValidate onSubmit={submit}>
          <h3 id="create-title" style={{ fontSize: 'var(--font-size-xl)', margin: 0 }}>
            Create a team member account
          </h3>
          <div className="field">
            <label htmlFor="m-name">Full name</label>
            <input
              className="input"
              id="m-name"
              type="text"
              autoComplete="off"
              required
              ref={nameRef}
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="m-email">Email</label>
            <input
              className="input"
              id="m-email"
              type="email"
              autoComplete="off"
              required
              value={draft.email}
              onChange={(e) => onChange({ ...draft, email: e.target.value })}
            />
            <span className="field-hint">
              We email this address a link so they can set their own password. You never see it.
            </span>
          </div>
          <div className="cluster" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-secondary" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary btn-lg" type="submit" disabled={pending}>
              {pending ? 'Creating…' : 'Create account'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
