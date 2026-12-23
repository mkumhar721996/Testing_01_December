import type { ReactNode } from 'react';
import Icon from './Icon';
import styles from './AppShell.module.css';

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Main">
        <h1 className={styles.brand}>
          <span>Test Run Dashboard</span>
        </h1>
        <a href="#/" aria-current="page">
          <Icon name="clock" />
          Live runs
        </a>
      </nav>
      <div className={styles.main}>
        <header className={styles.top}>
          <span className={styles.spacer} />
          <span className="avatar" aria-hidden="true" />
        </header>
        <main className={`${styles.content} page`}>{children}</main>
      </div>
    </div>
  );
}
