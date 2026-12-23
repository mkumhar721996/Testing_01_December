import { useEffect, useState, type FormEvent } from 'react';
import { getFirstPasswordLink, setFirstPassword } from '../api';
import Brand from './Brand';
import PasswordField from './PasswordField';
import styles from './Auth.module.css';
import { useFocus } from './useFocus';

const MIN_LENGTH = 8;

type Phase = 'checking' | 'default' | 'short' | 'loading' | 'success' | 'expired';

type Props = { token: string; onNavigate: (path: string) => void };

export default function SetFirstPassword({ token, onNavigate }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<Phase>('checking');
  const heading = useFocus<HTMLHeadingElement>(phase === 'success' || phase === 'expired');

  useEffect(() => {
    let current = true;
    getFirstPasswordLink(token).then((result) => {
      if (!current) return;
      if (result.kind === 'ok') {
        setEmail(result.data.email);
        setPhase('default');
      } else {
        setPhase('expired');
      }
    });
    return () => {
      current = false;
    };
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_LENGTH) {
      setPhase('short');
      return;
    }
    setPhase('loading');
    const result = await setFirstPassword(token, password);
    if (result.kind === 'ok') setPhase('success');
    else if (result.kind === 'invalid') setPhase('short');
    else setPhase('expired');
  }

  const showForm = phase === 'default' || phase === 'short' || phase === 'loading';

  return (
    <main className={styles.auth} aria-busy={phase === 'checking'}>
      <Brand />
      <section className="card auth-card stack" aria-labelledby="fp-h">
        <div className="stack stack-sm">
          <h2 id="fp-h" tabIndex={-1} ref={heading}>
            Set your password
          </h2>
          {showForm && (
            <p className={styles.muted}>
              An admin created an account for <strong className="mono">{email}</strong>. Choose a
              password to finish.
            </p>
          )}
        </div>

        {phase === 'success' && (
          <div className="stack">
            <div className="alert alert-success" role="status">
              Password set. Your account has the admin role.
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="button"
              onClick={() => onNavigate('/sign-in')}
            >
              Sign in
            </button>
          </div>
        )}

        {phase === 'expired' && (
          <div className="stack">
            <div className="alert alert-warning" role="alert">
              This link has expired or was already used. Ask an admin to send a new one.
            </div>
            <button
              className={`btn btn-secondary ${styles.block}`}
              type="button"
              onClick={() => onNavigate('/sign-in')}
            >
              Go to sign in
            </button>
          </div>
        )}

        {showForm && (
          <form className="stack" noValidate onSubmit={submit}>
            <div className="field">
              <PasswordField
                id="fp-pw"
                label="New password"
                value={password}
                autoComplete="new-password"
                describedBy="fp-rule fp-err"
                onChange={setPassword}
              />
              <span className={styles.rule} id="fp-rule">
                At least 8 characters.
              </span>
              {phase === 'short' && (
                <span className="field-error" id="fp-err" role="alert">
                  Use at least 8 characters. This password has {password.length}.
                </span>
              )}
            </div>
            <button
              className={`btn btn-primary btn-lg ${styles.block}`}
              type="submit"
              disabled={phase === 'loading'}
            >
              {phase === 'loading' ? 'Setting password…' : 'Set password'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
