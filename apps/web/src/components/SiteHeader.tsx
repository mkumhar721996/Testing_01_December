import Icon from './Icon';
import { navigate, linkClick } from '../routes';
import styles from './SiteHeader.module.css';

export default function SiteHeader() {
  return (
    <header className={styles.header}>
      <button type="button" className={styles.logo} onClick={() => navigate('/home')}>
        <Icon name="home" />
        Acme Food
      </button>
      <nav className={styles.nav} aria-label="Main">
        <a href="/home" onClick={linkClick('/home')}>
          Menu
        </a>
        <a href="/sign-in" aria-current="page" onClick={linkClick('/sign-in')}>
          Sign in
        </a>
      </nav>
    </header>
  );
}
