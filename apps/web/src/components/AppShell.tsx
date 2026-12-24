import { useState, type ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import styles from './AppShell.module.css';

const NAV: { id: string; label: string; href: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', href: '/', icon: 'home' },
  { id: 'boards', label: 'Boards', href: '/boards', icon: 'kanban' },
  { id: 'my-tasks', label: 'My tasks', href: '/my-tasks', icon: 'check' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: 'sliders' },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const current = 'overview';

  return (
    <div className={styles.shell}>
      <nav
        id="app-nav"
        aria-label="Main"
        className={`${styles.nav} ${open ? styles.navOpen : ''}`}
      >
        <a className={styles.brand} href="/">
          <span className={styles.mark} aria-hidden="true">
            <Icon name="users" />
          </span>
          <span>School Manager</span>
        </a>
        {NAV.map((item) => (
          <a
            key={item.id}
            className={styles.item}
            href={item.href}
            aria-current={item.id === current ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
      <div className={styles.main}>
        <header className={styles.header}>
          <button
            type="button"
            className={`btn btn-ghost btn-icon ${styles.menu}`}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="app-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {/* the menu glyph is not in the starter sprite; it is the shell's own, as in app-shell.html */}
            <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className={styles.title}>School Manager</h1>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
