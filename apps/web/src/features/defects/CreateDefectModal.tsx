import { useRef, useState, type FormEvent } from 'react';
import { createDefect } from '../../api/client';
import type { DefectDetail, DefectOptions } from '../../api/types';
import { Modal } from '../../components/Modal';
import styles from './CreateDefectModal.module.css';

type Props = {
  projectId: number;
  options: DefectOptions;
  viewerName: string;
  onClose: () => void;
  onCreated: (defect: DefectDetail) => void;
};

export function CreateDefectModal({ projectId, options, viewerName, onClose, onCreated }: Props) {
  const titleRef = useRef<HTMLInputElement>(null);
  const severityRef = useRef<HTMLSelectElement>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('');
  const [priority, setPriority] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const badTitle = showErrors && !title.trim();
  const badSeverity = showErrors && !severity;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!title.trim()) return titleRef.current?.focus();
    if (!severity) return severityRef.current?.focus();
    setSaving(true);
    setServerError(null);
    try {
      const defect = await createDefect(projectId, {
        title: title.trim(),
        description: description.trim(),
        severity,
        ...(priority ? { priority } : {}),
      });
      onCreated(defect);
    } catch {
      setServerError('We couldn’t report this defect. Your entries are still here, so try again.');
      setSaving(false);
    }
  }

  return (
    <Modal title="Report a defect" onClose={onClose}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {serverError && (
          <div className="alert alert-danger" role="alert">
            {serverError}
          </div>
        )}
        <div className="field">
          <label htmlFor="c-title">Title</label>
          <input
            id="c-title"
            ref={titleRef}
            className={`input${badTitle ? ' is-invalid' : ''}`}
            type="text"
            required
            autoComplete="off"
            value={title}
            aria-invalid={badTitle || undefined}
            aria-describedby="c-title-err"
            onChange={(e) => setTitle(e.target.value)}
          />
          {badTitle && (
            <span className="field-error" id="c-title-err" role="alert">
              Enter a title so people can recognise this defect.
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="c-desc">
            Description <span className="text-muted">(optional)</span>
          </label>
          <textarea
            id="c-desc"
            className="textarea"
            rows={4}
            placeholder="What happened, and what did you expect?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="c-sev">Severity</label>
            <select
              id="c-sev"
              ref={severityRef}
              className={`select${badSeverity ? ' is-invalid' : ''}`}
              required
              value={severity}
              aria-invalid={badSeverity || undefined}
              aria-describedby="c-sev-err"
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="" disabled>
                Choose severity
              </option>
              {options.severities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            {badSeverity && (
              <span className="field-error" id="c-sev-err" role="alert">
                Choose a severity.
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="c-pri">
              Priority <span className="text-muted">(optional)</span>
            </label>
            <select
              id="c-pri"
              className="select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="" disabled>
                Choose priority
              </option>
              {options.priorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-sm text-muted" style={{ margin: 0 }}>
          Reporter: {viewerName} (you). Status starts as New and the owner as Unassigned until a
          project manager assigns it.
        </p>
        <div className="form-actions cluster">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Reporting…' : 'Report defect'}
          </button>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
