import { useCallback, useEffect, useState } from 'react';
import { listRuns } from '../api';
import type { Run } from '../api';
import styles from './RunsScreen.module.css';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; runs: Run[] };

export default function RunsScreen({ onNewRun }: { onNewRun: () => void }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  const fetchRuns = useCallback(() => {
    setLoad({ status: 'loading' });
    listRuns()
      .then((runs) => setLoad({ status: 'ready', runs }))
      .catch(() => setLoad({ status: 'error' }));
  }, []);

  useEffect(fetchRuns, [fetchRuns]);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>Runs</h2>
          <span className={styles.muted}>Every run your team has started</span>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary btn-lg" type="button" onClick={onNewRun}>
            New run
          </button>
        </div>
      </div>
      {load.status === 'loading' && (
        <div className="card" aria-busy="true" role="status" aria-label="Loading runs">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`skeleton ${styles.skeletonRow}`} />
          ))}
        </div>
      )}
      {load.status === 'error' && (
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't load the runs.</strong>
            <span>Your sign-in is fine; the list is not available right now.</span>
            <span>
              <button className="btn btn-secondary btn-sm" type="button" onClick={fetchRuns}>
                Try again
              </button>
            </span>
          </div>
        </div>
      )}
      {load.status === 'ready' && load.runs.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <h3>No runs yet</h3>
            <p>Runs your team starts appear here, with their results.</p>
          </div>
        </div>
      )}
      {load.status === 'ready' && load.runs.length > 0 && (
        <div className="card card-flush">
          <table className={styles.tbl}>
            <thead>
              <tr>
                <th>Run</th>
              </tr>
            </thead>
            <tbody>
              {load.runs.map((run) => (
                <tr key={run.id}>
                  <td>{run.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
