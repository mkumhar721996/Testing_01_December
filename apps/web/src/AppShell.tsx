import { useState, type ReactNode } from 'react';
import styles from './AppShell.module.css';

type NavItem = { id: string; label: string; icon: string };

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'boards', label: 'Boards', icon: 'kanban' },
  { id: 'my-tasks', label: 'My tasks', icon: 'check' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
];

// Defects live under Boards, so that section is the current one on every screen of this story.
const CURRENT_NAV_ID = 'boards';

function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`/icons.svg#i-${name}`} />
    </svg>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <nav id="app-nav" className={styles.nav} aria-label="Main" hidden={!navOpen}>
        <a className={styles.brand} href="/">
          <span className={styles.brandMark} aria-hidden="true">
            P
          </span>
          <span>Product</span>
        </a>
        {NAV_ITEMS.map((item) => (
          <a
            key={item.id}
            className={styles.navItem}
            href={item.id === CURRENT_NAV_ID ? '/' : '#'}
            aria-current={item.id === CURRENT_NAV_ID ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
      <div className={styles.main}>
        <header className={styles.header}>
          <button
            className={`btn btn-ghost ${styles.menu}`}
            type="button"
            aria-controls="app-nav"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((open) => !open)}
          >
            Menu
          </button>
          <div className={styles.spacer} />
          <button className="btn btn-ghost btn-icon" type="button" aria-label="Search">
            <Icon name="search" />
          </button>
          <button className="btn btn-ghost btn-icon" type="button" aria-label="Alerts">
            <Icon name="bell" />
          </button>
          <span className="avatar" aria-hidden="true">
            ME
          </span>
        </header>
        <main className={`app-content ${styles.content}`}>{children}</main>
        <footer className={styles.footer}>Product name · Help · Privacy</footer>
      </div>
    </div>
  );
}
