import { useEffect, useState, type FormEvent } from 'react';
import { checkResetToken, resetPassword } from '../api/auth';
import { ApiError } from '../api/client';
import CenteredCard from '../components/CenteredCard';
import Icon from '../components/Icon';
import { navigate, queryParam } from '../routes';

type State = 'checking' | 'form' | 'expired' | 'used' | 'error' | 'done';

export default function ResetPasswordPage() {
  const token = queryParam('token') ?? '';
  const [state, setState] = useState<State>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function fromFailure(failure: unknown): State {
    if (failure instanceof ApiError && failure.code === 'link_expired') return 'expired';
    if (failure instanceof ApiError && (failure.code === 'link_used' || failure.status === 404)) {
      return 'used';
    }
    return 'error';
  }

  useEffect(() => {
    checkResetToken(token).then(
      () => setState('form'),
      (failure) => setState(fromFailure(failure)),
    );
  }, [token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('The passwords do not match.');
    setPending(true);
    try {
      await resetPassword(token, password);
      setState('done');
    } catch (failure) {
      setState(fromFailure(failure));
    } finally {
      setPending(false);
    }
  }

  if (state === 'checking') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Reset your password</h1>
        <div className="skeleton" style={{ height: 'var(--control-height-lg)' }} />
      </CenteredCard>
    );
  }
  if (state === 'expired' || state === 'used') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">
          {state === 'expired' ? 'This reset link has expired' : 'This reset link was already used'}
        </h1>
        <p>Request a new link and we will email it to you.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/forgot-password')}>
          Request a new link
        </button>
      </CenteredCard>
    );
  }
  if (state === 'error') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Reset your password</h1>
        <div className="alert alert-danger" role="alert">
          <Icon name="flag" />
          <p>We couldn&apos;t check this link. Try again.</p>
        </div>
      </CenteredCard>
    );
  }
  if (state === 'done') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Password changed</h1>
        <p>You can now sign in with your new password.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/sign-in')}>
          Sign in
        </button>
      </CenteredCard>
    );
  }
  return (
    <CenteredCard>
      <h1 className="text-2xl">Choose a new password</h1>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="rp-password">New password</label>
          <input
            className="input"
            id="rp-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
          />
          <p className="field-hint">At least 8 characters.</p>
        </div>
        <div className="field">
          <label htmlFor="rp-confirm">Confirm new password</label>
          <input
            className={`input${error ? ' is-invalid' : ''}`}
            id="rp-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'rp-error' : undefined}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError(null);
            }}
          />
          {error && (
            <p className="field-error" id="rp-error">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          Change password
        </button>
      </form>
    </CenteredCard>
  );
}
