import { useEffect, useState } from 'react';
import { home, type HomeView } from '../api';
import iconsUrl from '../../design/icons.svg?url';
import styles from './AppHome.module.css';

type Props = { onSignOut: () => void; onUnauthorized: (code: string) => void };
type State =
  | { kind: 'loading' }
  | { kind: 'ready'; data: HomeView }
  | { kind: 'ended' }
  | { kind: 'error' };

const ROLES: Record<string, { label: string; badge: string }> = {
  employee: { label: 'Employee', badge: 'badge-primary' },
  manager: { label: 'Manager', badge: 'badge-teal' },
  hr_administrator: { label: 'HR administrator', badge: 'badge-indigo' },
  payroll_administrator: { label: 'Payroll administrator', badge: 'badge-indigo' },
};

const VIEWS = {
  employee: { title: 'Your week', note: 'Employee view: only your own records.' },
  manager: { title: 'Your team', note: 'Manager view: your reporting team.' },
  admin: { title: 'Administration', note: 'Administrator view: accounts and payroll.' },
};

export default function AppHome({ onSignOut, onUnauthorized }: Props) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let current = true;
    home().then((result) => {
      if (!current) return;
      if (result.ok) setState({ kind: 'ready', data: result.data });
      else if (result.code === 'account_deactivated') setState({ kind: 'ended' });
      else if (result.status === 401) onUnauthorized(result.code);
      else setState({ kind: 'error' });
    });
    return () => {
      current = false;
    };
  }, [onUnauthorized]);

  const role = state.kind === 'ready' ? ROLES[state.data.role] : undefined;

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <strong>Product</strong>
        <div className="cluster">
          {role && <span className={`badge ${role.badge}`}>{role.label}</span>}
          <button className="btn btn-secondary" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className="page">
        {state.kind === 'loading' && (
          <div className="stack" aria-busy="true">
            <div className={`skeleton ${styles.skeleton}`} />
            <div className={`skeleton ${styles.skeleton}`} />
          </div>
        )}
        {state.kind === 'ready' && (
          <div className="stack">
            <div className="page-header">
              <h2 className="page-title">{VIEWS[state.data.view].title}</h2>
            </div>
            <p className={styles.muted}>{VIEWS[state.data.view].note}</p>
          </div>
        )}
        {state.kind === 'ended' && (
          <div className="empty-state">
            <div className={styles.illus} aria-hidden="true">
              <svg className="icon" style={{ width: 'var(--icon-size-lg)', height: 'var(--icon-size-lg)' }}>
                <use href={`${iconsUrl}#i-user`} />
              </svg>
            </div>
            <h2 className={styles.title}>Your session has ended</h2>
            <p className={styles.muted}>
              Your account was deactivated, so this page is closed. Contact HR if you think this is
              a mistake.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => onUnauthorized('ended')}>
              Go to sign in
            </button>
          </div>
        )}
        {state.kind === 'error' && (
          <div className="empty-state">
            <h2 className={styles.title}>We couldn&apos;t load this page</h2>
            <p className={styles.muted}>Try again in a moment.</p>
          </div>
        )}
      </main>
    </div>
  );
}
