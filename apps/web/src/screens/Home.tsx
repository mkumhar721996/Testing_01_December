import { useEffect, useState } from 'react';
import { me, signOut, type User } from '../api';
import Brand from './Brand';
import styles from './Auth.module.css';

/** The signed-in panel: where "Continue" lands. Signed-out visitors go to Sign in. */
export default function Home({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    me().then((result) => {
      if (result.kind === 'ok') setUser(result.data);
      else onNavigate('/sign-in');
    });
  }, [onNavigate]);

  async function leave() {
    await signOut();
    onNavigate('/sign-in');
  }

  return (
    <main className={styles.auth} aria-busy={user === null}>
      <Brand />
      {user && (
        <section className="card auth-card stack" aria-labelledby="home-h">
          <h2 id="home-h">You are signed in</h2>
          <div className={styles.roleRow}>
            <span className="mono">{user.email}</span>
            <span className={`badge badge-primary ${styles.badge}`}>
              {user.role === 'admin' ? 'Admin' : 'Customer'}
            </span>
          </div>
          {user.role === 'admin' && (
            <button
              className={`btn btn-primary ${styles.block}`}
              type="button"
              onClick={() => onNavigate('/admin/accounts')}
            >
              Open team accounts
            </button>
          )}
          <button className={`btn btn-secondary ${styles.block}`} type="button" onClick={leave}>
            Sign out
          </button>
        </section>
      )}
    </main>
  );
}
