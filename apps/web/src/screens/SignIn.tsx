import { useState, type FormEvent } from 'react';
import { signIn, signOut, type User } from '../api';
import Brand from './Brand';
import PasswordField from './PasswordField';
import styles from './Auth.module.css';
import { useFocus } from './useFocus';

const REFUSED = 'The email address or password is incorrect. Check them and try again.';
const LOCKED = 'Too many failed sign-in attempts. Try again in 15 minutes.';

type Phase = 'default' | 'error' | 'loading' | 'locked' | 'success';

type Props = {
  onNavigate: (path: string) => void;
  notice: boolean;
  initialEmail: string;
};

export default function SignIn({ onNavigate, notice, initialEmail }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<Phase>('default');
  const [user, setUser] = useState<User | null>(null);
  const heading = useFocus<HTMLHeadingElement>(phase === 'success' || phase === 'error' || phase === 'locked');

  const showForm = phase === 'default' || phase === 'error' || phase === 'loading';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPhase('loading');
    const result = await signIn(email.trim(), password);
    if (result.kind === 'ok') {
      setUser(result.data);
      setPassword('');
      setPhase('success');
    } else {
      setPhase(result.kind === 'locked' ? 'locked' : 'error');
    }
  }

  async function leave() {
    await signOut();
    setUser(null);
    setPhase('default');
  }

  return (
    <main className={styles.auth}>
      <Brand />
      <section className="card auth-card stack" aria-labelledby="si-h">
        <div className="stack stack-sm">
          <h2 id="si-h" tabIndex={-1} ref={heading}>
            Sign in
          </h2>
          {showForm && (
            <p className={styles.muted}>Use the email address and password for your account.</p>
          )}
        </div>

        {phase === 'default' && notice && (
          <div className="alert alert-success" role="status">
            Account created. Sign in with the email address and password you just chose.
          </div>
        )}
        {phase === 'error' && (
          <div className="alert alert-danger" role="alert">
            {REFUSED}
          </div>
        )}
        {phase === 'locked' && (
          <div className="alert alert-warning" role="alert">
            {LOCKED}
          </div>
        )}

        {phase === 'success' && user && (
          <div className="stack">
            <div className="alert alert-success" role="status">
              You are signed in.
            </div>
            <div className={styles.roleRow}>
              <span className="mono">{user.email}</span>
              <span className={`badge badge-primary ${styles.badge}`}>
                {user.role === 'admin' ? 'Admin' : 'Customer'}
              </span>
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="button"
              onClick={() => onNavigate(user.role === 'admin' ? '/admin/accounts' : '/')}
            >
              {user.role === 'admin' ? 'Open team accounts' : 'Continue'}
            </button>
            <button className={styles.linkBtn} type="button" onClick={leave}>
              Sign out
            </button>
          </div>
        )}

        {showForm && (
          <form className="stack" noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor="si-email">Email address</label>
              <input
                className="input"
                id="si-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <PasswordField
                id="si-pw"
                label="Password"
                value={password}
                autoComplete="current-password"
                onChange={setPassword}
              />
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="submit"
              disabled={phase === 'loading'}
            >
              {phase === 'loading' ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        {phase === 'locked' && (
          <div className="stack stack-sm">
            <p className={styles.muted}>
              Sign-in for this account resumes 15 minutes after the fifth failed attempt, even with
              the correct password.
            </p>
            <button
              className={`btn btn-secondary ${styles.block}`}
              type="button"
              onClick={() => setPhase('default')}
            >
              Back to sign in
            </button>
          </div>
        )}

        {showForm && (
          <p className={styles.authFoot}>
            New here?{' '}
            <button className={styles.linkBtn} type="button" onClick={() => onNavigate('/sign-up')}>
              Create an account
            </button>
          </p>
        )}
      </section>
    </main>
  );
}
