import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { api, ApiError } from './api';
import styles from './EmployeeForm.module.css';
import { Employee, EmployeeInput, Options, STATUSES } from './types';

const REQUIRED = [
  'name',
  'work_email',
  'department',
  'job_title',
  'manager_id',
  'start_date',
  'status',
];
const LABELS: Record<string, string> = {
  name: 'Full name',
  work_email: 'Work email',
  department: 'Department',
  job_title: 'Job title',
  manager_id: 'Manager',
  start_date: 'Start date',
  status: 'Status',
};
const OPTIONAL = [
  ['phone', 'Phone', 'tel'],
  ['date_of_birth', 'Date of birth', 'date'],
  ['address', 'Address', 'text'],
  ['emergency_contact_name', 'Emergency contact name', 'text'],
  ['emergency_contact_phone', 'Emergency contact phone', 'tel'],
] as const;

type Mode = 'create' | 'edit';
type Problem = 'duplicate' | 'forbidden' | 'failed' | null;
type Item = { value: string; label: string };

const blank = (initial?: Employee): EmployeeInput => ({
  name: initial?.name ?? '',
  work_email: initial?.work_email ?? '',
  department: initial?.department ?? '',
  job_title: initial?.job_title ?? '',
  manager_id: initial?.manager_id ? String(initial.manager_id) : '',
  start_date: initial?.start_date ?? '',
  status: initial?.status ?? 'Active',
  phone: initial?.phone ?? '',
  address: initial?.address ?? '',
  date_of_birth: initial?.date_of_birth ?? '',
  emergency_contact_name: initial?.emergency_contact_name ?? '',
  emergency_contact_phone: initial?.emergency_contact_phone ?? '',
});

interface Props {
  mode: Mode;
  initial?: Employee;
}

export default function EmployeeForm({ mode, initial }: Props) {
  const [values, setValues] = useState<EmployeeInput>(() => blank(initial));
  const [options, setOptions] = useState<Options>({ departments: [], managers: [] });
  const [missing, setMissing] = useState<string[]>([]);
  const [problem, setProblem] = useState<Problem>(null);
  const [duplicateMessage, setDuplicateMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ id: number; invitation_sent: boolean } | null>(null);

  useEffect(() => {
    api<Options>('/employees/options')
      .then(setOptions)
      .catch(() => undefined);
  }, []);

  const noun = mode === 'create' ? 'add employees' : 'edit employee records';
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setProblem(null);
    const empty = REQUIRED.filter((k) => !values[k].trim());
    setMissing(empty);
    if (empty.length) return;
    const body: Record<string, unknown> = { ...values, manager_id: Number(values.manager_id) };
    for (const [key] of OPTIONAL) body[key] = values[key].trim() || null;
    setSaving(true);
    try {
      if (mode === 'create') {
        const res = await api<{ id: number; invitation_sent: boolean }>('/employees', {
          method: 'POST',
          body,
        });
        setCreated(res);
      } else {
        await api(`/employees/${initial!.id}`, { method: 'PATCH', body });
        window.location.hash = `#/employees/${initial!.id}`;
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setProblem('forbidden');
      else if (err instanceof ApiError && err.status === 409) {
        setDuplicateMessage(err.message);
        setProblem('duplicate');
      } else setProblem('failed');
    } finally {
      setSaving(false);
    }
  }

  if (problem === 'forbidden') {
    return (
      <div className="empty-state">
        <h2>Only HR can {noun}</h2>
        <p>Ask someone in HR to make this change.</p>
      </div>
    );
  }

  if (created) {
    return (
      <div className="alert alert-success" role="status">
        <h2>Employee record created</h2>
        <ul className={styles.statusList}>
          <li>Sign-in account created for {values.work_email}</li>
          <li>
            {created.invitation_sent
              ? 'Invitation email sent'
              : "We couldn't send the invitation email"}
          </li>
        </ul>
        <div className="cluster">
          <a className="btn btn-primary" href={`#/employees/${created.id}`}>
            View record
          </a>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setValues(blank());
              setCreated(null);
            }}
          >
            Add another employee
          </button>
        </div>
      </div>
    );
  }

  const error = (key: string) => {
    if (key === 'work_email' && problem === 'duplicate')
      return 'This work email already has a record.';
    return missing.includes(key) ? `Enter ${LABELS[key].toLowerCase()}.` : '';
  };

  const field = (
    key: string,
    label: string,
    control: (props: Record<string, unknown>) => ReactNode,
    optional = false,
  ) => {
    const msg = error(key);
    const props = {
      id: key,
      name: key,
      value: values[key],
      onChange: (ev: { target: { value: string } }) => set(key, ev.target.value),
      'aria-invalid': msg ? true : undefined,
      'aria-describedby': msg ? `${key}-error` : undefined,
    };
    return (
      <div className="field" key={key}>
        <label htmlFor={key}>
          {label}
          {optional ? ' (optional)' : ''}
        </label>
        {control(props)}
        {msg && (
          <span className="field-error" id={`${key}-error`}>
            {msg}
          </span>
        )}
      </div>
    );
  };

  const text = (type: string) => (props: Record<string, unknown>) => (
    <input type={type} {...props} />
  );
  const select = (items: Item[]) => (props: Record<string, unknown>) => (
    <select {...props}>
      <option value="">Select…</option>
      {items.map((i) => (
        <option key={i.value} value={i.value}>
          {i.label}
        </option>
      ))}
    </select>
  );

  const submitLabel =
    mode === 'create'
      ? saving
        ? 'Creating…'
        : 'Create employee'
      : saving
        ? 'Saving…'
        : 'Save changes';

  return (
    <form onSubmit={submit} noValidate className="stack form-page">
      {missing.length > 0 && (
        <div className="alert alert-danger" role="alert">
          {mode === 'create' ? 'No record was created. ' : 'No changes were saved. '}
          Fill in the 7 required fields.
        </div>
      )}
      {problem === 'duplicate' && (
        <div className="alert alert-danger" role="alert">
          No record was created. {duplicateMessage}
        </div>
      )}
      {problem === 'failed' && (
        <div className="alert alert-danger" role="alert">
          We couldn't save this record. Try again.
        </div>
      )}
      {saving && (
        <div className="alert alert-info" role="status">
          {mode === 'create' ? 'Creating the record…' : 'Saving the record…'}
        </div>
      )}
      <fieldset className={`${styles.fieldset} form-section`}>
        <legend className={styles.legend}>Job details</legend>
        {field('name', LABELS.name, text('text'))}
        {field('work_email', LABELS.work_email, text('email'))}
        {field(
          'department',
          LABELS.department,
          select(options.departments.map((d) => ({ value: d, label: d }))),
        )}
        {field('job_title', LABELS.job_title, text('text'))}
        {field(
          'manager_id',
          LABELS.manager_id,
          select(options.managers.map((m) => ({ value: String(m.id), label: m.name }))),
        )}
        {field('start_date', LABELS.start_date, text('date'))}
        {field('status', LABELS.status, select(STATUSES.map((s) => ({ value: s, label: s }))))}
        {mode === 'edit' && values.status === 'Terminated' && (
          <div className="alert alert-warning">
            Terminated employees can no longer sign in and are hidden from people outside HR.
          </div>
        )}
      </fieldset>
      <fieldset className={`${styles.fieldset} form-section`}>
        <legend className={styles.legend}>Personal details</legend>
        {OPTIONAL.map(([key, label, type]) => field(key, label, text(type), true))}
      </fieldset>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {submitLabel}
        </button>
        <a className="btn btn-secondary" href={initial ? `#/employees/${initial.id}` : '#/'}>
          Cancel
        </a>
      </div>
    </form>
  );
}
