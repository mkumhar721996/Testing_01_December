import { useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, setPassword as sendPassword } from '../api';
import styles from './SignInScreen.module.css';

const MIN_LENGTH = 10;
const EXPIRED =
  'This link has expired or was already used. Ask a teammate to create a new account link for you.';
const TRY_AGAIN = 'Something went wrong. Please try again.';

export default function SetPasswordScreen({ onSignIn }: { onSignIn: () => void }) {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The passwords do not match.');
      return;
    }
    setError('');
    setPending(true);
    try {
      await sendPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? EXPIRED : TRY_AGAIN);
      setPending(false);
    }
  }

  return (
    <main className={styles.auth}>
      <div className={`${styles.card} stack stack-lg`}>
        <h1 className={styles.brand}>Test Run Dashboard</h1>
        <div className={`card stack ${styles.panel}`}>
          <h2 className={styles.title}>Set your password</h2>
          {done ? (
            <div className="stack">
              <div className="alert alert-success" role="status">
                Your password is set.
              </div>
              <a
                className="btn btn-primary btn-lg"
                href="/sign-in"
                onClick={(e) => {
                  e.preventDefault();
                  onSignIn();
                }}
              >
                Sign in
              </a>
            </div>
          ) : (
            <>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <form className="stack" noValidate onSubmit={submit}>
                <div className="field">
                  <label htmlFor="new-password">New password</label>
                  <input
                    className="input"
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <span className="field-hint">At least {MIN_LENGTH} characters.</span>
                </div>
                <div className="field">
                  <label htmlFor="confirm-password">Confirm password</label>
                  <input
                    className="input"
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary btn-lg" type="submit" disabled={pending}>
                  Set password
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
