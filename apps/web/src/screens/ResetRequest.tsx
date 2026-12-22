import { useState, type FormEvent } from 'react';
import { requestReset } from '../api';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

export default function ResetRequest({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await requestReset(email);
    setSentTo(email);
  }

  return (
    <AuthLayout>
      <h2 className={styles.title}>Reset your password</h2>
      {sentTo === null ? (
        <form className="stack" onSubmit={submit} noValidate>
          <p className={styles.muted}>
            Enter your work email. We will send a link that is valid for 1 hour.
          </p>
          <div className="field">
            <label htmlFor="rp-email">Email</label>
            <input
              className="input"
              id="rp-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-lg" type="submit">
            Send reset link
          </button>
          <button className={styles.link} type="button" onClick={onBack}>
            Back to sign in
          </button>
        </form>
      ) : (
        <div className="stack">
          <div className="alert alert-success" role="status">
            If an account exists for {sentTo}, a reset link is on its way.
          </div>
          <button className={styles.link} type="button" onClick={onBack}>
            Back to sign in
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
