import { useState, type FormEvent } from 'react';
import { login } from '../api/auth';
import { ApiError } from '../api/client';
import { linkClick, navigate } from '../routes';
import Icon from './Icon';
import styles from '../pages/AuthCard.module.css';

const BAD_CREDENTIALS = 'Email or password is not right. Check both and try again.';
const GENERIC_FAILURE = 'We could not sign you in. Try again in a moment.';

export default function SignInForm({ onPaused }: { onPaused: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await login(email, password);
      navigate('/home');
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 429) onPaused();
      else if (failure instanceof ApiError && failure.status === 401) setError(BAD_CREDENTIALS);
      else setError(GENERIC_FAILURE);
    } finally {
      setPending(false);
    }
  }

  const invalid = error ? { 'aria-invalid': true, 'aria-describedby': 'si-error' } : {};

  return (
    <section className="card stack" aria-labelledby="si-title">
      <h2 className="text-xl" id="si-title">
        Welcome back
      </h2>
      <SignInNotice />
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="si-email">Email</label>
          <input
            className={`input${error ? ' is-invalid' : ''}`}
            id="si-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            {...invalid}
          />
        </div>
        <div className="field">
          <label htmlFor="si-password">Password</label>
          <input
            className={`input${error ? ' is-invalid' : ''}`}
            id="si-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            {...invalid}
          />
          <a
            href="/forgot-password"
            className={`${styles.link} ${styles.tall}`}
            onClick={linkClick('/forgot-password')}
          >
            Forgot password?
          </a>
        </div>
        {error && (
          <div className="alert alert-danger" id="si-error" role="alert">
            <Icon name="flag" />
            <p>{error}</p>
          </div>
        )}
        {error ? (
          <button type="button" className="btn btn-primary" onClick={() => setError(null)}>
            Try again
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={pending}>
            Sign in
          </button>
        )}
        <p>
          New here?{' '}
          <a
            href="#register-title"
            className={styles.link}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('reg-name')?.focus();
            }}
          >
            Create an account
          </a>
        </p>
      </form>
    </section>
  );
}

function SignInNotice() {
  const reason = new URLSearchParams(window.location.search).get('reason');
  if (reason === 'order') {
    return (
      <div className="alert alert-info" role="status">
        <Icon name="bell" />
        <p>Sign in or create an account to place your order.</p>
      </div>
    );
  }
  if (reason === 'expired') {
    return (
      <div className="alert alert-info" role="status">
        <Icon name="clock" />
        <p>You were signed out after 30 minutes of inactivity. Sign in again to carry on.</p>
      </div>
    );
  }
  return null;
}
