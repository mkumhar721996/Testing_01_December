import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import Icon from './Icon';
import styles from './AppShell.module.css';

// The shell has no HR sections, so Home sits under Overview and My profile under Settings.
export default function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const onProfile = pathname === '/profile';
  const itemClass = styles.navItem;

  return (
    <div className={styles.shell}>
      <nav
        id="app-nav"
        className={`${styles.nav} ${navOpen ? styles.navOpen : ''}`}
        aria-label="Main"
        onClick={() => setNavOpen(false)}
      >
        <span className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            H
          </span>
          <span>HR self-service</span>
        </span>
        <NavLink to="/" className={itemClass} aria-current={onProfile ? undefined : 'page'}>
          <Icon name="home" />
          <span>Overview</span>
        </NavLink>
        <NavLink to="/profile" className={itemClass} aria-current={onProfile ? 'page' : undefined}>
          <Icon name="sliders" />
          <span>Settings</span>
        </NavLink>
      </nav>
      <div className={styles.main}>
        <header className={styles.header}>
          <button
            className={`btn btn-ghost btn-icon ${styles.menu}`}
            type="button"
            aria-controls="app-nav"
            aria-expanded={navOpen}
            aria-label="Menu"
            onClick={() => setNavOpen((open) => !open)}
          >
            <Icon name="menu" />
          </button>
          <h1 className={styles.title}>HR self-service</h1>
        </header>
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
