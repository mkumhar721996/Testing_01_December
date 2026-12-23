import { useState, type FormEvent } from 'react';
import { signUp } from '../api';
import Brand from './Brand';
import PasswordField from './PasswordField';
import styles from './Auth.module.css';
import { useFocus } from './useFocus';

const MIN_LENGTH = 8;
const REFUSED =
  "We couldn't create an account with those details. Check them and try again, or sign in if you have an account.";

type Phase = 'default' | 'short' | 'refused' | 'loading' | 'success';

type Props = { onNavigate: (path: string) => void; onSignedUp: (email: string) => void };

export default function SignUp({ onNavigate, onSignedUp }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<Phase>('default');
  const [message, setMessage] = useState(REFUSED);
  const heading = useFocus<HTMLHeadingElement>(phase === 'success');

  const ruleOk = password.length >= MIN_LENGTH;
  const showForm = phase !== 'success';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_LENGTH) {
      setPhase('short');
      return;
    }
    setPhase('loading');
    const result = await signUp(email.trim(), password);
    if (result.kind === 'ok') {
      setPhase('success');
    } else if (result.kind === 'invalid' && result.detail === 'password_too_short') {
      setPhase('short');
    } else {
      setMessage(result.kind === 'refused' && result.message ? result.message : REFUSED);
      setPhase('refused');
    }
  }

  return (
    <main className={styles.auth}>
      <Brand />
      <section className="card auth-card stack" aria-labelledby="su-h">
        <div className="stack stack-sm">
          <h2 id="su-h" tabIndex={-1} ref={heading}>
            Create an account
          </h2>
          <p className={styles.muted}>Sign up with an email address and a password.</p>
        </div>

        {phase === 'refused' && (
          <div className="alert alert-danger" role="alert">
            {message}
          </div>
        )}

        {phase === 'success' && (
          <div className="stack">
            <div className="alert alert-success" role="status">
              Account created with the customer role.
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="button"
              onClick={() => onSignedUp(email.trim())}
            >
              Sign in
            </button>
          </div>
        )}

        {showForm && (
          <form className="stack" noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor="su-email">Email address</label>
              <input
                className="input"
                id="su-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <PasswordField
                id="su-pw"
                label="Password"
                value={password}
                autoComplete="new-password"
                describedBy="su-rule su-err"
                onChange={setPassword}
              />
              <span className={styles.rule} id="su-rule" data-ok={ruleOk}>
                At least 8 characters. {password.length} so far.
              </span>
              {phase === 'short' && (
                <span className="field-error" id="su-err" role="alert">
                  Use at least 8 characters. This password has {password.length}.
                </span>
              )}
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="submit"
              disabled={phase === 'loading'}
            >
              {phase === 'loading' ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        )}

        {showForm && (
          <p className={styles.authFoot}>
            Already have an account?{' '}
            <button className={styles.linkBtn} type="button" onClick={() => onNavigate('/sign-in')}>
              Sign in
            </button>
          </p>
        )}
      </section>
    </main>
  );
}
