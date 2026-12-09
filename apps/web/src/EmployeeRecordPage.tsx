import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';
import styles from './EmployeeRecordPage.module.css';
import { Employee, Options } from './types';

const BADGE = {
  Active: 'badge-success',
  'On leave': 'badge-warning',
  Terminated: 'badge-danger',
} as const;
const NOT_PROVIDED = 'Not provided';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

function Facts({ rows }: { rows: [string, string | null][] }) {
  return (
    <dl className={styles.facts}>
      {rows.map(([label, value]) => (
        <div key={label} className={styles.row}>
          <dt>{label}</dt>
          <dd>{value || NOT_PROVIDED}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function EmployeeRecordPage({ id }: { id: number }) {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [isHr, setIsHr] = useState(false);
  const [managerName, setManagerName] = useState<string | null>(null);

  const load = useCallback(() => {
    setState('loading');
    api<Employee>(`/employees/${id}`)
      .then((e) => {
        setEmployee(e);
        setState('ready');
        api<Options>('/employees/options')
          .then((o) => setManagerName(o.managers.find((m) => m.id === e.manager_id)?.name ?? null))
          .catch(() => setManagerName(null));
      })
      .catch((err) =>
        setState(err instanceof ApiError && err.status === 404 ? 'missing' : 'error'),
      );
    api<{ is_hr: boolean }>('/auth/me')
      .then((me) => setIsHr(me.is_hr))
      .catch(() => setIsHr(false));
  }, [id]);

  useEffect(load, [load]);

  if (state === 'loading')
    return <div className="skeleton" aria-busy="true" aria-label="Loading employee" />;
  if (state === 'missing')
    return (
      <div className="empty-state">
        <h2>We couldn't find that employee</h2>
        <p>The record may not exist, or you may not have access to it.</p>
      </div>
    );
  if (state === 'error' || !employee)
    return (
      <div className="alert alert-danger" role="alert">
        We couldn't load this record.{' '}
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Try again
        </button>
      </div>
    );

  return (
    <div className="stack">
      <div className="page-header">
        <div className={styles.idHead}>
          <span className="avatar" aria-hidden="true">
            {initials(employee.name)}
          </span>
          <div className="page-title">
            <h1>{employee.name}</h1>
            <span className={styles.mono}>{employee.employee_number}</span>
          </div>
          <span className={`badge ${BADGE[employee.status]}`}>{employee.status}</span>
        </div>
        {isHr && (
          <a className="btn btn-primary" href={`#/employees/${employee.id}/edit`}>
            Edit record
          </a>
        )}
      </div>
      {isHr && employee.status === 'Terminated' && (
        <div className="alert alert-warning">
          This employee is terminated. They cannot sign in and only HR can see this record.
        </div>
      )}
      <section className="card stack" aria-labelledby="job-details">
        <h2 id="job-details">Job details</h2>
        <Facts
          rows={[
            ['Work email', employee.work_email],
            ['Department', employee.department],
            ['Job title', employee.job_title],
            ['Manager', managerName ?? (employee.manager_id ? `Employee ${employee.manager_id}` : null)],
            ['Start date', employee.start_date],
          ]}
        />
      </section>
      <section className="card stack" aria-labelledby="personal-details">
        <h2 id="personal-details">Personal details</h2>
        <Facts
          rows={[
            ['Phone', employee.phone],
            ['Date of birth', employee.date_of_birth],
            ['Address', employee.address],
            ['Emergency contact', employee.emergency_contact_name],
            ['Emergency contact phone', employee.emergency_contact_phone],
          ]}
        />
      </section>
    </div>
  );
}
