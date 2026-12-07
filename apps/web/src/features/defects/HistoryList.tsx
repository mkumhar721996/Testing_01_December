import type { HistoryEntry } from '../../api/types';
import { formatDate } from '../../lib/formatDate';
import styles from './DefectDetailPage.module.css';

export function HistoryList({ history }: { history: HistoryEntry[] }) {
  return (
    <ul className={styles.history}>
      {history.map((entry, index) => (
        <li key={index}>
          <span className="text-sm text-muted">
            {formatDate(entry.at)}, {entry.actor.name}
          </span>
          <br />
          {entry.text}
        </li>
      ))}
    </ul>
  );
}
