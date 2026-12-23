import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth';
import styles from './SignInScreen.module.css';

const REFUSED = "We couldn't sign you in. Check your email and password and try again.";

export default function SignInScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [refused, setRefused] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setRefused(false);
    try {
      await signIn(email.trim(), password);
      onSignedIn();
    } catch {
      setRefused(true);
      setPassword('');
      setPending(false);
    }
  }

  return (
    <main className={styles.auth}>
      <div className={`${styles.card} stack stack-lg`}>
        <h1 className={styles.brand}>Test Run Dashboard</h1>
        <div className={`card stack ${styles.panel}`}>
          <div className="stack stack-sm">
            <h2 className={styles.title}>Sign in</h2>
            <p className={styles.muted}>Use the account your team created for you in the dashboard.</p>
          </div>
          {refused && (
            <div className="alert alert-danger" role="alert">
              {REFUSED}
            </div>
          )}
          <form className="stack" noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                className="input"
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                className="input"
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <span className="field-hint">Forgot it? Ask a teammate to create a new account link for you.</span>
            </div>
            <button className="btn btn-primary btn-lg" type="submit" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
