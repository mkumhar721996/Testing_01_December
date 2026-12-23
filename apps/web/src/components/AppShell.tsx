import type { ReactNode } from 'react';
import icons from '../../design/icons.svg';
import styles from './AppShell.module.css';

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Main">
        <h1 className={styles.brand}>Test Run Dashboard</h1>
        <a href="/" aria-current="page">
          <svg className="icon" aria-hidden="true">
            <use href={`${icons}#i-plus`} />
          </svg>
          New run
        </a>
      </nav>
      <div className={styles.main}>
        <header className={styles.top} />
        <main className={`${styles.content} page`}>{children}</main>
      </div>
    </div>
  );
}
