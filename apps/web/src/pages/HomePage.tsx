import type { SignedInUser } from '../auth/api';
import styles from './HomePage.module.css';

export default function HomePage({ user }: { user: SignedInUser | null }) {
  return (
    <main className={`page ${styles.home}`}>
      <h2>Home</h2>
      {user && <p>Signed in as {user.name}.</p>}
    </main>
  );
}
