import { useState, type FormEvent } from 'react';
import { forgotPassword } from '../api/auth';
import CenteredCard from '../components/CenteredCard';
import { navigate } from '../routes';
import { EMAIL_FORMAT_MESSAGE, isEmail } from '../validation';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!isEmail(email)) {
      setError(EMAIL_FORMAT_MESSAGE);
      return;
    }
    setPending(true);
    try {
      await forgotPassword(email.trim());
      setSentTo(email.trim());
    } catch {
      setError('We could not send the link. Try again in a moment.');
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Check your email</h1>
        <p>
          If an account exists for <strong>{sentTo}</strong>, we have sent a link to reset your
          password. The link works for 1 hour.
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/sign-in')}>
          Back to sign in
        </button>
      </CenteredCard>
    );
  }

  return (
    <CenteredCard>
      <h1 className="text-2xl">Reset your password</h1>
      <p className="text-muted">Enter your email address and we will send you a reset link.</p>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="fp-email">Email</label>
          <input
            className={`input${error ? ' is-invalid' : ''}`}
            id="fp-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'fp-email-err' : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
          {error && (
            <p className="field-error" id="fp-email-err">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          Send reset link
        </button>
      </form>
    </CenteredCard>
  );
}
