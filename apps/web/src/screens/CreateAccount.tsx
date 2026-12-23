import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminAccount,
  listAccounts,
  me,
  resendLink,
  signOut,
  type Account,
  type CreatedAccount,
  type User,
} from '../api';
import Brand from './Brand';
import styles from './Auth.module.css';
import { useFocus } from './useFocus';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Load =
  | { state: 'loading' }
  | { state: 'forbidden' }
  | { state: 'error' }
  | { state: 'ready'; user: User; accounts: Account[] };

type Outcome = { kind: 'sent' | 'unsent'; account: CreatedAccount } | null;

const ROLE_LABEL = { admin: 'Admin', customer: 'Customer' } as const;
const ROLE_BADGE = { admin: 'badge-primary', customer: 'badge-teal' } as const;
const STATUS_LABEL = { active: 'Active', invitation_sent: 'Invitation sent' } as const;
const STATUS_BADGE = { active: 'badge-success', invitation_sent: 'badge-warning' } as const;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function CreateAccount({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const notice = useFocus<HTMLDivElement>(outcome);

  const refresh = useCallback(async () => {
    const [who, list] = await Promise.all([me(), listAccounts()]);
    if (who.kind === 'ok' && list.kind === 'ok') {
      setLoad({ state: 'ready', user: who.data, accounts: list.data });
    } else if (
      who.kind === 'unauthenticated' ||
      who.kind === 'forbidden' ||
      list.kind === 'unauthenticated' ||
      list.kind === 'forbidden'
    ) {
      setLoad({ state: 'forbidden' });
    } else {
      setLoad({ state: 'error' });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const heading = useFocus<HTMLHeadingElement>(load.state === 'forbidden');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setEmailError(true);
      return;
    }
    setEmailError(false);
    setSaving(true);
    const result = await createAdminAccount(value);
    setSaving(false);
    if (result.kind === 'ok') {
      setEmail('');
      setOutcome({ kind: result.data.email_sent ? 'sent' : 'unsent', account: result.data });
      await refresh();
    } else if (result.kind === 'unauthenticated' || result.kind === 'forbidden') {
      setLoad({ state: 'forbidden' });
    } else {
      setEmailError(true);
    }
  }

  async function resend(account: CreatedAccount) {
    const result = await resendLink(account.id);
    if (result.kind === 'ok') {
      setOutcome({ kind: result.data.email_sent ? 'sent' : 'unsent', account: result.data });
    }
  }

  async function leave() {
    await signOut();
    onNavigate('/sign-in');
  }

  if (load.state === 'forbidden') {
    return (
      <main className={styles.adminWrap}>
        <div className="card stack">
          <div className="empty-state" role="alert">
            <h2 tabIndex={-1} ref={heading}>
              Only admins can create admin accounts
            </h2>
            <p>Your request was refused. Sign in with an admin account, or ask an admin to add you.</p>
            <button className="btn btn-primary" type="button" onClick={() => onNavigate('/sign-in')}>
              Go to sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  const accounts = load.state === 'ready' ? load.accounts : [];
  const others = load.state === 'ready' ? accounts.filter((a) => a.email !== load.user.email) : [];

  return (
    <>
      <header className={styles.topbar}>
        <Brand />
        <span className={styles.crumb}>Settings / Team</span>
        <span className={styles.spacer} />
        {load.state === 'ready' && (
          <>
            <span className={styles.muted}>{load.user.email}</span>
            <span className={`badge badge-primary ${styles.badge}`}>{ROLE_LABEL[load.user.role]}</span>
          </>
        )}
        <button className="btn btn-ghost" type="button" onClick={leave}>
          Sign out
        </button>
      </header>
      <main className={`${styles.adminWrap} page`}>
        <div className="page-header">
          <div className="page-title">
            <h2 className={styles.pageTitle}>Team accounts</h2>
            <p className={styles.muted}>
              Admins create new admin accounts. Each person sets their own password from an emailed
              link.
            </p>
          </div>
        </div>

        {outcome?.kind === 'sent' && (
          <div className="alert alert-success" role="status" tabIndex={-1} ref={notice}>
            Account saved. We sent a first-password link to <strong>{outcome.account.email}</strong>.
          </div>
        )}
        {outcome?.kind === 'unsent' && (
          <div className="alert alert-danger" role="alert" tabIndex={-1} ref={notice}>
            The account is saved, but we couldn&apos;t send the first-password link.{' '}
            <button className={styles.linkBtn} type="button" onClick={() => resend(outcome.account)}>
              Resend link
            </button>
          </div>
        )}
        {load.state === 'error' && (
          <div className="alert alert-danger" role="alert">
            We couldn&apos;t load the accounts. Try again in a moment.
          </div>
        )}

        <div className={styles.adminGrid}>
          <section className="card stack" aria-labelledby="ad-f">
            <h3 id="ad-f">Add an admin account</h3>
            <form className="stack" noValidate onSubmit={submit}>
              <div className="field">
                <label htmlFor="ad-email">Email address</label>
                <input
                  className={`input${emailError ? ' is-invalid' : ''}`}
                  id="ad-email"
                  type="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                  aria-describedby="ad-hint ad-ferr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <span className="field-hint" id="ad-hint">
                  We email this address a link to set the first password.
                </span>
                {emailError && (
                  <span className="field-error" id="ad-ferr" role="alert">
                    Enter an email address like name@example.com.
                  </span>
                )}
              </div>
              <div className={styles.roleRow}>
                <span>Role</span>
                <span className={`badge badge-primary ${styles.badge}`}>Admin</span>
              </div>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Creating account…' : 'Create account and send link'}
              </button>
            </form>
          </section>

          <section className="stack" aria-labelledby="ad-l">
            <h3 id="ad-l">Accounts</h3>
            {load.state === 'loading' && (
              <div aria-busy="true">
                <div className={`skeleton ${styles.skelRow}`} />
                <div className={`skeleton ${styles.skelRow}`} />
                <div className={`skeleton ${styles.skelRow}`} />
              </div>
            )}
            {load.state === 'ready' && accounts.length > 0 && (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Email address</th>
                      <th scope="col">Role</th>
                      <th scope="col">Status</th>
                      <th scope="col">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((a) => (
                      <tr key={a.id}>
                        <td className={styles.cellEmail}>{a.email}</td>
                        <td>
                          <span className={`badge ${ROLE_BADGE[a.role]} ${styles.badge}`}>
                            {ROLE_LABEL[a.role]}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[a.status]} ${styles.badge}`}>
                            {STATUS_LABEL[a.status]}
                          </span>
                        </td>
                        <td>{formatDate(a.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {load.state === 'ready' && others.length === 0 && (
              <div className="card">
                <div className="empty-state">
                  <h3>No other accounts yet</h3>
                  <p>Accounts you create appear here with their role and status.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
