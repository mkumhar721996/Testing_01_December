import { useEffect, useState, type FormEvent } from 'react';
import { checkResetToken, confirmReset } from '../api';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

type Props = { token: string; onSignIn: () => void; onRequestNew: () => void };
type Phase = 'checking' | 'form' | 'invalid' | 'success';

export default function SetNewPassword({ token, onSignIn, onRequestNew }: Props) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(false);

  useEffect(() => {
    let current = true;
    checkResetToken(token).then((result) => {
      if (current) setPhase(result.ok ? 'form' : 'invalid');
    });
    return () => {
      current = false;
    };
  }, [token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMismatch(password !== confirm);
    if (password !== confirm) return;
    const result = await confirmReset(token, password);
    if (result.ok) setPhase('success');
    else if (result.code === 'password_too_short')
      setError(
        `The password must be at least 8 characters. This one has ${password.length}. It was not saved.`,
      );
    else if (result.status === 410) setPhase('invalid');
    else setError('We could not save the password. Try again.');
  }

  if (phase === 'checking')
    return (
      <AuthLayout>
        <div className="stack" aria-busy="true">
          <div className={`skeleton ${styles.skeleton}`} />
          <div className={`skeleton ${styles.skeleton}`} />
        </div>
      </AuthLayout>
    );

  if (phase === 'success')
    return (
      <AuthLayout>
        <h2 className={styles.title}>Password changed</h2>
        <div className="alert alert-success" role="status">
          Your new password is saved. Sign in with it now.
        </div>
        <button className="btn btn-primary btn-lg" type="button" onClick={onSignIn}>
          Go to sign in
        </button>
      </AuthLayout>
    );

  if (phase === 'invalid')
    return (
      <AuthLayout>
        <h2 className={styles.title}>This link is no longer valid</h2>
        <div className="alert alert-danger" role="alert">
          Reset links work once and expire after 1 hour. This one has expired or was already used.
        </div>
        <button className="btn btn-primary btn-lg" type="button" onClick={onRequestNew}>
          Send a new link
        </button>
        <button className={styles.link} type="button" onClick={onSignIn}>
          Back to sign in
        </button>
      </AuthLayout>
    );

  return (
    <AuthLayout>
      <form className="stack" onSubmit={submit} noValidate>
        <h2 className={styles.title}>Set a new password</h2>
        <div className="field">
          <label htmlFor="np-1">New password</label>
          <input
            className={error ? 'input is-invalid' : 'input'}
            id="np-1"
            type="password"
            autoComplete="new-password"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'np-1e' : 'np-1h'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? (
            <span className="field-error" id="np-1e" role="alert">
              {error}
            </span>
          ) : (
            <span className="field-hint" id="np-1h">
              At least 8 characters.
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="np-2">Confirm new password</label>
          <input
            className={mismatch ? 'input is-invalid' : 'input'}
            id="np-2"
            type="password"
            autoComplete="new-password"
            aria-invalid={mismatch ? true : undefined}
            aria-describedby={mismatch ? 'np-2e' : undefined}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {mismatch && (
            <span className="field-error" id="np-2e" role="alert">
              The two passwords do not match. Nothing was saved.
            </span>
          )}
        </div>
        <button className="btn btn-primary btn-lg" type="submit">
          Save new password
        </button>
      </form>
    </AuthLayout>
  );
}
