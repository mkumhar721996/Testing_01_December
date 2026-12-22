import { useState, type FormEvent } from 'react';
import { signIn } from '../api';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

export type Notice = 'signed-out' | 'session-expired' | 'login-required';

type Props = {
  notice: Notice | null;
  onSignedIn: () => void;
  onForgot: () => void;
};

type Failure = { kind: 'failed' } | { kind: 'locked'; lockedUntil: Date };

function lockedText(until: Date) {
  const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
  const time = until.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const unit = minutes === 1 ? 'minute' : 'minutes';
  return `This account is temporarily locked after 5 failed sign-ins. Try again in ${minutes} ${unit}, at ${time}, or reset your password now.`;
}

export default function SignIn({ notice, onSignedIn, onForgot }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    const result = await signIn(email, password);
    if (result.ok) {
      onSignedIn();
      return;
    }
    setBusy(false);
    setFailure(
      result.code === 'account_locked' && result.lockedUntil
        ? { kind: 'locked', lockedUntil: new Date(result.lockedUntil) }
        : { kind: 'failed' },
    );
  }

  return (
    <AuthLayout>
      <h2 className={styles.title}>Sign in</h2>
      {notice === 'login-required' && (
        <div className="alert alert-info" role="status">
          Sign in to open that page. Your work stays where you left it.
        </div>
      )}
      {notice === 'signed-out' && (
        <div className="alert alert-success" role="status">
          You have signed out. Pages that need an account are closed until you sign in again.
        </div>
      )}
      {notice === 'session-expired' && (
        <div className="alert alert-warning" role="alert">
          Your session ended after 30 minutes without activity. Sign in again to continue.
        </div>
      )}
      {failure?.kind === 'failed' && (
        <div className="alert alert-danger" role="alert">
          Sign-in failed. Check your email and password and try again.
        </div>
      )}
      {failure?.kind === 'locked' && (
        <div className="alert alert-danger" role="alert">
          {lockedText(failure.lockedUntil)}
        </div>
      )}
      {busy ? (
        <div className="stack" aria-busy="true">
          <div className={`skeleton ${styles.skeleton}`} />
          <div className={`skeleton ${styles.skeleton}`} />
          <button className="btn btn-primary btn-lg" type="button" disabled>
            Signing in…
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="si-email">Email</label>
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
            <div className="cluster-between">
              <label htmlFor="si-pw">Password</label>
              <button type="button" className={styles.link} onClick={onForgot}>
                Forgot password?
              </button>
            </div>
            <input
              className="input"
              id="si-pw"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-lg" type="submit">
            Sign in
          </button>
        </form>
      )}
      <p className={`${styles.muted} ${styles.small}`}>
        Accounts are created by your administrator. Need access? Ask HR.
      </p>
    </AuthLayout>
  );
}
