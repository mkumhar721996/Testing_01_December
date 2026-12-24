import { useEffect, useState } from 'react';
import { ApiError, fetchHrDashboard, type HrDashboardData } from '../api/hr';
import styles from './HrDashboardPage.module.css';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; data: HrDashboardData }
  | { kind: 'forbidden' }
  | { kind: 'error' };

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

export default function HrDashboardPage() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    fetchHrDashboard()
      .then((data) => active && setState({ kind: 'ready', data }))
      .catch((error: unknown) => {
        if (!active) return;
        const denied = error instanceof ApiError && (error.status === 401 || error.status === 403);
        setState({ kind: denied ? 'forbidden' : 'error' });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page">
      <header className="page-header">
        <h1>HR dashboard</h1>
      </header>
      <div className="page-body">
        {state.kind === 'loading' && <div className="skeleton" aria-busy="true">&nbsp;</div>}
        {state.kind === 'forbidden' && (
          <div className="empty-state">
            <h3>Access restricted</h3>
            <p>The HR dashboard is not available for your account.</p>
          </div>
        )}
        {state.kind === 'error' && (
          <div className="alert alert-danger" role="alert">
            The HR dashboard could not be loaded. Try again later.
          </div>
        )}
        {state.kind === 'ready' && (
          <div className={styles.sections}>
            <section className="card">
              <h2>Headcount</h2>
              <div className={styles.stats}>
                <Stat label="Active employees" value={state.data.headcount.total} />
                {state.data.headcount.by_department.map((d) => (
                  <Stat key={d.department} label={d.department} value={d.count} />
                ))}
              </div>
            </section>
            <section className="card">
              <h2>Leave</h2>
              <div className={styles.stats}>
                <Stat label="On leave today" value={state.data.leave.on_leave_today} />
                <Stat label="Pending requests" value={state.data.leave.pending_requests} />
              </div>
            </section>
            <section className="card">
              <h2>Open HR tasks</h2>
              {state.data.open_tasks.length === 0 ? (
                <div className="empty-state">
                  <p>No open HR tasks.</p>
                </div>
              ) : (
                <ul className={styles.list}>
                  {state.data.open_tasks.map((task) => (
                    <li key={task.id}>
                      {task.title} <span className={styles.due}>due {task.due_date}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
