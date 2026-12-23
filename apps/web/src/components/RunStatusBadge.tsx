import type { RunStatus } from '../api/runs';
import styles from './RunStatusBadge.module.css';

const BADGES: Record<RunStatus, { className: string; label: string }> = {
  running: { className: 'badge-primary', label: 'In progress' },
  failed: { className: 'badge-danger', label: 'Failed' },
  stopped_partway: { className: 'badge-warning', label: 'Stopped partway' },
  stopped_by_user: { className: 'badge-info', label: 'Stopped by the user' },
  finished: { className: 'badge-success', label: 'Finished' },
};

export default function RunStatusBadge({ status }: { status: RunStatus }) {
  const { className, label } = BADGES[status];
  return (
    <span className={`badge ${className} ${styles.badge}`}>
      {status === 'running' && <span className={styles.liveDot} aria-hidden="true" />}
      {label}
    </span>
  );
}
