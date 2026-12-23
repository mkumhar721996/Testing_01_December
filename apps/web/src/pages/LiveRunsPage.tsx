import { listRuns, type RunSummary } from '../api/runs';
import ProgressMeter from '../components/ProgressMeter';
import RunStatusBadge from '../components/RunStatusBadge';
import { pluralRuns, relativeTime } from '../format';
import { POLL_INTERVAL_MS, usePolling } from '../hooks/usePolling';
import styles from './LiveRunsPage.module.css';

function RunLink({ run, note }: { run: RunSummary; note: string }) {
  return (
    <a className={`btn btn-ghost ${styles.rowLink}`} href={`#/runs/${run.id}`}>
      <span>
        <span className="mono">{run.key}</span> {run.name}
        <br />
        <span className={`muted ${styles.note}`}>{note}</span>
      </span>
    </a>
  );
}

export default function LiveRunsPage() {
  const { data, error, loading, refresh } = usePolling(listRuns, {
    intervalMs: POLL_INTERVAL_MS,
    keepGoing: () => true,
  });

  if (loading) {
    return (
      <>
        <h2 className={styles.title}>Live runs</h2>
        <div className="card" aria-busy="true" role="status" aria-label="Loading live runs">
          <div className={`skeleton ${styles.skeletonRow}`} />
          <div className={`skeleton ${styles.skeletonRow}`} />
          <div className={`skeleton ${styles.skeletonRow}`} />
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <h2 className={styles.title}>Live runs</h2>
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't load the live runs.</strong>
            <span>Your runs are not affected; this list is not available right now.</span>
            <span>
              <button className="btn btn-secondary btn-sm" type="button" onClick={refresh}>
                Try again
              </button>
            </span>
          </div>
        </div>
      </>
    );
  }

  const { in_progress: live, recently_ended: ended } = data;
  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>Live runs</h2>
          <span className="muted">{pluralRuns(live.length)}</span>
        </div>
      </div>

      {error && (
        <div className="alert alert-warning" role="status">
          We couldn't refresh the live runs. Showing the last update.
        </div>
      )}

      {live.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <h3>No runs in progress</h3>
            <p>Runs your team is executing appear here and update as they go.</p>
            <a className="btn btn-primary btn-lg" href="#/runs/new">
              Start a run
            </a>
          </div>
        </div>
      ) : (
        <div className="stack">
          <h3 className={styles.sectionTitle}>In progress</h3>
          <p className={`muted ${styles.note}`}>Progress updates while you keep this page open.</p>
          <div className="card card-flush">
            <table className={styles.tbl} aria-label="In progress">
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Status</th>
                  <th className={styles.meter}>Progress</th>
                  <th className={styles.hideSm}>Started by</th>
                </tr>
              </thead>
              <tbody>
                {live.map((run) => (
                  <tr key={run.id}>
                    <td>
                      <RunLink run={run} note={`Started ${relativeTime(run.started_at)}`} />
                    </td>
                    <td>
                      <RunStatusBadge status={run.status} />
                    </td>
                    <td className={styles.meter}>
                      <ProgressMeter
                        done={run.done}
                        total={run.total}
                        label={`${run.key} progress`}
                      />
                      <span className={`muted ${styles.note}`}>
                        {run.done} of {run.total} tests done
                      </span>
                    </td>
                    <td className={styles.hideSm}>{run.started_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {ended.length > 0 && (
        <div className="stack">
          <h3 className={styles.sectionTitle}>Recently ended</h3>
          <div className="card card-flush">
            <table className={styles.tbl} aria-label="Recently ended">
              <thead>
                <tr>
                  <th>Run</th>
                  <th>How it ended</th>
                  <th className={styles.hideSm}>When</th>
                </tr>
              </thead>
              <tbody>
                {ended.map((run) => (
                  <tr key={run.id}>
                    <td>
                      <RunLink run={run} note={`Ran ${run.done} of ${run.total} tests`} />
                    </td>
                    <td>
                      <RunStatusBadge status={run.status} />
                    </td>
                    <td className={styles.hideSm}>
                      {run.ended_at ? relativeTime(run.ended_at) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
