import type { ReactNode } from 'react';
import iconsUrl from '../../design/icons.svg?url';
import styles from './Auth.module.css';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.wrap}>
      <div className="auth-card">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            <svg className="icon">
              <use href={`${iconsUrl}#i-kanban`} />
            </svg>
          </span>
          Product
        </div>
        <div className={`card stack ${styles.card}`}>{children}</div>
      </div>
    </div>
  );
}
