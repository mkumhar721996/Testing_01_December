import type { MouseEvent, ReactNode } from 'react';
import type { User } from '../api';
import Icon from './Icon';
import type { IconName } from './Icon';
import styles from './AppShell.module.css';

type NavItem = { id: string; label: string; href: string; icon: IconName };

const NAV: NavItem[] = [
  { id: 'runs', label: 'Runs', href: '/runs', icon: 'clock' },
  { id: 'new-run', label: 'New run', href: '/runs/new', icon: 'plus' },
  { id: 'members', label: 'Team members', href: '/members', icon: 'users' },
];

type Props = {
  user: User;
  path: string;
  onNavigate: (href: string) => void;
  onSignOut: () => void;
  children: ReactNode;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function AppShell({ user, path, onNavigate, onSignOut, children }: Props) {
  const go = (href: string) => (event: MouseEvent) => {
    event.preventDefault();
    onNavigate(href);
  };
  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Main">
        <h1 className={styles.brand}>Test Run Dashboard</h1>
        {NAV.map((item) => (
          <a
            key={item.id}
            href={item.href}
            onClick={go(item.href)}
            aria-current={path === item.href ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            {item.label}
          </a>
        ))}
      </nav>
      <div className={styles.main}>
        <header className={styles.top}>
          <span className={styles.muted}>Signed in as {user.name}</span>
          <span className={styles.spacer} />
          <span className="avatar" aria-hidden="true">
            {initials(user.name)}
          </span>
          <button className="btn btn-secondary btn-sm" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </header>
        <main className={`${styles.content} page`}>{children}</main>
      </div>
    </div>
  );
}
