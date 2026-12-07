import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, getDefect, getDefectOptions, getMembers, patchDefect } from '../../api/client';
import type { DefectDetail, DefectOptions, Member, PatchDefectInput } from '../../api/types';
import { useToast } from '../../components/Toast';
import { SeverityBadge, StatusBadge } from './DefectBadges';
import styles from './DefectDetailPage.module.css';
import { DeleteNoticeModal } from './DeleteNoticeModal';
import { HistoryList } from './HistoryList';
import { PersonCell } from './PersonCell';

type Load =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'missing' }
  | { state: 'ready'; defect: DefectDetail };

type TriageField = 'severity' | 'priority' | 'assignee';

const REMOVED_SUFFIX = ' removed from the project; owner cleared';
const LOCKED_HINT = 'Only a project manager can change this.';

function roleNote(defect: DefectDetail): string {
  const { can_edit_text: editText, can_triage: triage } = defect.permissions;
  const reporter = defect.reporter.name;
  if (triage && editText) {
    return 'You manage this project and reported this defect, so you can edit everything on this page except status.';
  }
  if (triage) {
    return `You manage this project, so you can set severity, priority and owner. Only the reporter, ${reporter}, can edit the title and description.`;
  }
  if (editText) {
    return 'You reported this defect, so you can edit its title and description. A project manager sets severity, priority and owner.';
  }
  return `This defect is read only for you. Only the reporter, ${reporter}, can edit the title and description, and a project manager sets severity, priority and owner.`;
}

// The latest history row says when an owner was cleared by a member's removal.
function removedMember(defect: DefectDetail): string | null {
  const latest = defect.history[0]?.text;
  if (defect.assignee || !latest?.endsWith(REMOVED_SUFFIX)) return null;
  return latest.slice(0, -REMOVED_SUFFIX.length);
}

function Prop({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className={styles.prop}>
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="field-label">{label}</span>}
      {children}
    </div>
  );
}

type TextFormProps = {
  defect: DefectDetail;
  error: ReactNode;
  onSave: (changes: PatchDefectInput) => Promise<void>;
  onNothingToSave: () => void;
};

// Starts from the defect's saved values and keeps what the person typed if a save fails.
function TextForm({ defect, error, onSave, onNothingToSave }: TextFormProps) {
  const [title, setTitle] = useState(defect.title);
  const [description, setDescription] = useState(defect.description);
  const [titleError, setTitleError] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setTitleError(true);
      document.getElementById('d-title')?.focus();
      return;
    }
    setTitleError(false);
    const changes: PatchDefectInput = {};
    if (title.trim() !== defect.title) changes.title = title.trim();
    if (description.trim() !== defect.description) changes.description = description.trim();
    if (Object.keys(changes).length === 0) return onNothingToSave();
    setSaving(true);
    await onSave(changes);
    setSaving(false);
  }

  return (
    <form className="card stack" onSubmit={onSubmit} noValidate>
      <h2 className={styles.heading}>Title and description</h2>
      <div className="field">
        <label htmlFor="d-title">Title</label>
        <input
          id="d-title"
          className={`input${titleError ? ' is-invalid' : ''}`}
          value={title}
          aria-invalid={titleError || undefined}
          aria-describedby="d-title-err"
          onChange={(e) => setTitle(e.target.value)}
        />
        {titleError && (
          <span className="field-error" id="d-title-err" role="alert">
            Enter a title. Your description is still here.
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="d-desc">Description</label>
        <textarea
          id="d-desc"
          className="textarea"
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      {error}
      <div className="form-actions cluster">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

export default function DefectDetailPage() {
  const defectId = Number(useParams().defectId);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [members, setMembers] = useState<Member[]>([]);
  const [options, setOptions] = useState<DefectOptions>({ severities: [], priorities: [] });
  const [showDelete, setShowDelete] = useState(false);
  const [toast, showToast] = useToast();
  const [saveError, setSaveError] = useState<{ field: string; message: string } | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  const fetchDefect = useCallback(() => {
    setLoad({ state: 'loading' });
    getDefect(defectId).then(
      (defect) => setLoad({ state: 'ready', defect }),
      (error) => setLoad({ state: error instanceof ApiError && error.status === 404 ? 'missing' : 'error' }),
    );
  }, [defectId]);

  useEffect(fetchDefect, [fetchDefect]);

  const projectId = load.state === 'ready' ? load.defect.project_id : null;
  useEffect(() => {
    if (projectId === null) return;
    getMembers(projectId)
      .then(setMembers)
      .catch(() => undefined);
    getDefectOptions()
      .then(setOptions)
      .catch(() => undefined);
  }, [projectId]);

  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  if (load.state === 'loading') {
    return (
      <div className="page" data-layout="split" aria-busy="true">
        <h1 className="page-title">Loading defect…</h1>
        <div className="stack">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`skeleton ${styles.skeletonRow}`} />
          ))}
        </div>
      </div>
    );
  }

  if (load.state === 'missing') {
    return (
      <div className="page" data-layout="split">
        <div className="empty-state">
          <h1>We couldn’t find this defect</h1>
          <p className="text-muted">It may have been moved, or you may not be a member of its project.</p>
        </div>
      </div>
    );
  }

  if (load.state === 'error') {
    return (
      <div className="page" data-layout="split">
        <h1 className="page-title">Defect</h1>
        <div className="alert alert-danger" role="alert">
          <div className="stack-sm">
            <strong>We couldn’t load this defect</strong>
            <span>Check your connection and try again.</span>
            <div>
              <button className="btn btn-secondary btn-sm" type="button" onClick={fetchDefect}>
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { defect } = load;
  const { can_edit_text: canEditText, can_triage: canTriage } = defect.permissions;
  const removed = removedMember(defect);

  async function save(changes: PatchDefectInput, field: string, successMessage: string, focus?: string) {
    setSaveError(null);
    try {
      const updated = await patchDefect(defect.id, changes);
      setLoad({ state: 'ready', defect: updated });
      showToast(successMessage);
    } catch (error) {
      const message = error instanceof ApiError ? error.detail : 'We couldn’t save this change.';
      setSaveError({ field, message: `${message} Your previous value is kept.` });
    }
    if (focus) setFocusId(focus);
  }

  function onTriageChange(field: TriageField, label: string, value: string) {
    const changes: PatchDefectInput =
      field === 'assignee'
        ? { assignee_id: value ? Number(value) : null }
        : { [field]: value };
    const shown = field === 'assignee' ? (members.find((m) => String(m.id) === value)?.name ?? 'Unassigned') : value;
    save(changes, field, `${label} set to ${shown}`, `d-${field}`);
  }

  const errorFor = (field: string) =>
    saveError?.field === field ? (
      <span className="field-error" role="alert">
        {saveError.message}
      </span>
    ) : null;

  return (
    <div className="page" data-layout="split">
      <div className="page-header">
        <div>
          <Link className="btn btn-ghost btn-sm" to={`/projects/${defect.project_id}/defects`}>
            Back to defects
          </Link>
          <p className={`${styles.mono} text-muted`}>
            {defect.key} in {defect.project_name}
          </p>
          <h1 className={`page-title ${styles.title}`}>{defect.title}</h1>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" type="button" onClick={() => setShowDelete(true)}>
            <svg className="icon" aria-hidden="true">
              <use href="/icons.svg#i-trash" />
            </svg>
            Delete defect
          </button>
        </div>
      </div>

      <div className="page-body stack">
        <div className="alert alert-info" role="note">
          {roleNote(defect)}
        </div>
        {defect.status === 'Resolved' && (
          <div className="alert alert-success" role="note">
            This defect is resolved. The reporter can still update its description.
          </div>
        )}
        {removed && (
          <div className="alert alert-warning" role="note">
            {removed} was removed from this project, so this defect is now unassigned. A project
            manager can assign it to a current member.
          </div>
        )}

        <div className="split">
          <div className="card stack">
            <h2 className={styles.heading}>Details</h2>
            <Prop label="Status">
              <span>
                <StatusBadge status={defect.status} />
              </span>
            </Prop>
            <Prop label="Severity" htmlFor={canTriage ? 'd-severity' : undefined}>
              {canTriage ? (
                <select
                  id="d-severity"
                  className="select"
                  value={defect.severity}
                  onChange={(e) => onTriageChange('severity', 'Severity', e.target.value)}
                >
                  {(options.severities.length ? options.severities : [defect.severity]).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <>
                  <SeverityBadge severity={defect.severity} />
                  <span className="field-hint">{LOCKED_HINT}</span>
                </>
              )}
              {errorFor('severity')}
            </Prop>
            <Prop label="Priority" htmlFor={canTriage ? 'd-priority' : undefined}>
              {canTriage ? (
                <select
                  id="d-priority"
                  className="select"
                  value={defect.priority ?? ''}
                  onChange={(e) => onTriageChange('priority', 'Priority', e.target.value)}
                >
                  {!defect.priority && (
                    <option value="" disabled>
                      Choose priority
                    </option>
                  )}
                  {(options.priorities.length || !defect.priority
                    ? options.priorities
                    : [defect.priority]
                  ).map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              ) : (
                <>
                  <span>{defect.priority ?? 'Not set'}</span>
                  <span className="field-hint">{LOCKED_HINT}</span>
                </>
              )}
              {errorFor('priority')}
            </Prop>
            <Prop label="Owner" htmlFor={canTriage ? 'd-assignee' : undefined}>
              {canTriage ? (
                <select
                  id="d-assignee"
                  className="select"
                  value={defect.assignee?.id ?? ''}
                  onChange={(e) => onTriageChange('assignee', 'Owner', e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {(members.length || !defect.assignee ? members : [defect.assignee]).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <PersonCell person={defect.assignee} />
                  <span className="field-hint">{LOCKED_HINT}</span>
                </>
              )}
              {errorFor('assignee')}
            </Prop>
            <Prop label="Reporter">
              <PersonCell person={defect.reporter} />
            </Prop>
          </div>

          <div className="stack">
            {canEditText ? (
              <TextForm
                defect={defect}
                error={errorFor('text')}
                onSave={(changes) => save(changes, 'text', 'Changes saved')}
                onNothingToSave={() => showToast('No changes to save')}
              />
            ) : (
              <div className="card stack">
                <h2 className={styles.heading}>Title and description</h2>
                <Prop label="Title">
                  <span>{defect.title}</span>
                  <span className="field-hint">Only the reporter can change the title and description.</span>
                </Prop>
                <Prop label="Description">
                  <span className={styles.preLine}>{defect.description || 'No description yet.'}</span>
                </Prop>
              </div>
            )}
            <div className="card stack">
              <h2 className={styles.heading}>History</h2>
              <HistoryList history={defect.history} />
            </div>
          </div>
        </div>
      </div>

      {showDelete && (
        <DeleteNoticeModal projectName={defect.project_name} onClose={() => setShowDelete(false)} />
      )}
      {toast}
    </div>
  );
}
