import { useEffect, useRef, useState } from 'react';
import { ApiError, getRun, stopRun, type RunDetail, type TestState } from '../api/runs';
import ProgressMeter from '../components/ProgressMeter';
import RunStatusBadge from '../components/RunStatusBadge';
import StopRunDialog from '../components/StopRunDialog';
import { percent, relativeTime } from '../format';
import { POLL_INTERVAL_MS, usePolling } from '../hooks/usePolling';
import styles from './RunPage.module.css';

const TOAST_MS = 4000;

const TEST_BADGES: Record<TestState, { className: string; label: string }> = {
  passed: { className: 'badge-success', label: 'Passed' },
  failed: { className: 'badge-danger', label: 'Failed' },
  running: { className: 'badge-primary', label: 'Running' },
  waiting: { className: 'badge-info', label: 'Waiting' },
};

function EndingAlert({ run }: { run: RunDetail }) {
  const ran = `${run.done} of ${run.total} tests ran`;
  const notRun = `It ran ${run.done} of ${run.total} tests; the others did not run.`;
  switch (run.status) {
    case 'failed':
      return (
        <div className="alert alert-danger" role="status">
          <strong>The run hit an error and ended.</strong>{' '}
          {run.error_summary ? `${run.error_summary} ` : ''}
          {`${ran}.`}
        </div>
      );
    case 'stopped_partway':
      return (
        <div className="alert alert-warning" role="status">
          <strong>The system halted this run partway.</strong> {`${notRun} Nobody pressed Stop.`}
        </div>
      );
    case 'stopped_by_user':
      return (
        <div className="alert alert-info" role="status">
          <strong>{`${run.stopped_by ?? 'A team member'} stopped this run.`}</strong> {notRun}
        </div>
      );
    case 'finished':
      return (
        <div className="alert alert-success" role="status">
          <strong>The run finished.</strong>{' '}
          {`All ${run.total} tests ran, with no error and no Stop.`}
        </div>
      );
    default:
      return null;
  }
}

export default function RunPage({ id }: { id: number }) {
  const { data: run, error, loading, refresh } = usePolling(() => getRun(id), {
    intervalMs: POLL_INTERVAL_MS,
    keepGoing: (r) => r.status === 'running',
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopFailed, setStopFailed] = useState(false);
  const [toast, setToast] = useState<string>();
  const stopButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const closeDialog = () => {
    setDialogOpen(false);
    setStopFailed(false);
    stopButton.current?.focus();
  };

  const confirmStop = async () => {
    if (!run) return;
    setStopping(true);
    setStopFailed(false);
    try {
      await stopRun(run.id);
      setDialogOpen(false);
      setToast(`Run ${run.key} stopped`);
      refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setDialogOpen(false);
        refresh();
      } else {
        setStopFailed(true);
      }
    } finally {
      setStopping(false);
    }
  };

  const back = (
    <nav aria-label="Breadcrumb">
      <a className="btn btn-ghost" href="#/">
        Back to live runs
      </a>
    </nav>
  );

  if (loading) {
    return (
      <>
        {back}
        <div className="card" aria-busy="true" role="status" aria-label="Loading run">
          <div className="stack">
            <div className={`skeleton ${styles.skeletonTitle}`} />
            <div className={`skeleton ${styles.skeletonBar}`} />
            <div className={`skeleton ${styles.skeletonRow}`} />
            <div className={`skeleton ${styles.skeletonRow}`} />
            <div className={`skeleton ${styles.skeletonRow}`} />
          </div>
        </div>
      </>
    );
  }

  if (!run) {
    return (
      <>
        {back}
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't load this run.</strong>
            <span>
              {error instanceof ApiError && error.status === 404
                ? 'This run does not exist.'
                : 'This run is not available right now.'}
            </span>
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

  const running = run.status === 'running';
  return (
    <>
      {back}
      <div className="stack">
        <div className="page-header">
          <div className="page-title">
            <h2 className={styles.runTitle}>{run.name}</h2>
            <span className="muted">
              <span className="mono">{run.key}</span> started by {run.started_by},{' '}
              {relativeTime(run.started_at)}
            </span>
          </div>
          <div className="page-actions cluster">
            <RunStatusBadge status={run.status} />
            {running ? (
              <button
                ref={stopButton}
                className="btn btn-danger btn-lg"
                type="button"
                onClick={() => setDialogOpen(true)}
              >
                Stop run
              </button>
            ) : (
              <a className="btn btn-secondary btn-lg" href={`#/runs/${run.id}/results`}>
                View results
              </a>
            )}
          </div>
        </div>

        {error && (
          <div className="alert alert-warning" role="status">
            We couldn't refresh this run. Showing the last update.
          </div>
        )}

        {running ? (
          <div className={`card ${styles.summary}`}>
            <div className={styles.summaryLine}>
              <span className={styles.big}>{`${run.done} of ${run.total} tests done`}</span>
              <span className="muted">{percent(run.done, run.total)}%</span>
            </div>
            <ProgressMeter done={run.done} total={run.total} label="Run progress" />
            <span className={`muted ${styles.small}`}>
              Updating live.{run.current_test ? ` Currently running: ${run.current_test}.` : ''}
            </span>
          </div>
        ) : (
          <EndingAlert run={run} />
        )}

        <div className="card card-flush">
          <div className={styles.testsHeader}>
            <h3 className={styles.sectionTitle}>Tests</h3>
          </div>
          <ul className={styles.tests}>
            {run.tests.map((test) => (
              <li key={test.id}>
                <span>{test.name}</span>
                <span className={`badge ${TEST_BADGES[test.state].className}`}>
                  {TEST_BADGES[test.state].label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {dialogOpen && (
        <StopRunDialog
          runKey={run.key}
          pending={stopping}
          failed={stopFailed}
          onConfirm={confirmStop}
          onClose={closeDialog}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
