import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { changePassword, getProfile, updateProfile, type ContactValues, type Profile } from '../api/client';
import Toast from '../components/Toast';
import styles from './ProfilePage.module.css';

type Banner = 'saved' | 'rejected' | 'failed' | null;
type PasswordMode = 'closed' | 'open' | 'done';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return dateFormat.format(new Date(year, month - 1, day));
}

function contactOf(profile: Profile): ContactValues {
  return { phone: profile.phone, address: profile.address, emergency_contact: profile.emergency_contact };
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function ReadOnlyField({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input className="input" id={id} value={value} readOnly aria-readonly="true" />
    </div>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [values, setValues] = useState<ContactValues | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<Banner>(null);
  const [toast, setToast] = useState('');

  const [passwordMode, setPasswordMode] = useState<PasswordMode>('closed');
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordFailed, setPasswordFailed] = useState(false);

  const phoneRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const clearToast = useCallback(() => setToast(''), []);

  const load = useCallback(() => {
    setLoadError(false);
    setProfile(null);
    getProfile()
      .then((loaded) => {
        setProfile(loaded);
        setValues(contactOf(loaded));
      })
      .catch(() => setLoadError(true));
  }, []);

  useEffect(load, [load]);

  // Move focus to whatever explains the result of the last submit.
  useEffect(() => {
    if (errors.phone) phoneRef.current?.focus();
    else if (banner) bannerRef.current?.focus();
  }, [errors, banner]);

  useEffect(() => {
    if (passwordErrors.current_password) currentRef.current?.focus();
    else if (passwordErrors.new_password) newRef.current?.focus();
    else if (passwordErrors.confirm) confirmRef.current?.focus();
    else if (passwordMode === 'done') passwordRef.current?.focus();
    else if (passwordMode === 'open') currentRef.current?.focus();
  }, [passwordErrors, passwordMode]);

  if (loadError) {
    return (
      <Frame toast={toast} onToastDone={clearToast}>
        <div className="form-page">
          <div className="alert alert-danger" role="alert">
            <strong>We couldn't load your profile.</strong> Your details are safe. Check your connection and try
            again.
            <div className={styles.retry}>
              <button className="btn btn-secondary btn-sm" type="button" onClick={load}>
                Try again
              </button>
            </div>
          </div>
        </div>
      </Frame>
    );
  }

  if (!profile || !values) {
    return (
      <Frame toast={toast} onToastDone={clearToast}>
        <div className="form-page" aria-busy="true">
          <div className="stack">
            <div className={`skeleton ${styles.skeletonLine}`} />
            <div className="grid-2">
              {[0, 1, 2, 3].map((key) => (
                <div key={key} className={`skeleton ${styles.skeletonField}`} />
              ))}
            </div>
            <div className={`skeleton ${styles.skeletonBlock}`} />
          </div>
        </div>
      </Frame>
    );
  }

  const setValue = (field: keyof ContactValues, value: string) =>
    setValues((current) => (current ? { ...current, [field]: value } : current));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!values) return;
    try {
      const result = await updateProfile(values);
      if (result.ok) {
        setProfile(result.data);
        setValues(contactOf(result.data));
        setErrors({});
        setBanner('saved');
        setToast('Changes saved');
      } else {
        setErrors(result.errors);
        setBanner('rejected');
      }
    } catch {
      setErrors({});
      setBanner('failed');
    }
  }

  function discard() {
    if (!profile) return;
    setValues(contactOf(profile));
    setErrors({});
    setBanner(null);
  }

  function openPassword() {
    setPasswords({ current: '', next: '', confirm: '' });
    setPasswordErrors({});
    setPasswordFailed(false);
    setPasswordMode('open');
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setPasswordFailed(false);
    if (passwords.next !== passwords.confirm) {
      setPasswordErrors({ confirm: 'The new password and its confirmation do not match.' });
      return;
    }
    try {
      const result = await changePassword(passwords.current, passwords.next);
      if (result.ok) {
        setPasswordErrors({});
        setPasswordMode('done');
        setToast('Password changed');
      } else {
        setPasswordErrors(result.errors);
      }
    } catch {
      setPasswordErrors({});
      setPasswordFailed(true);
    }
  }

  const phoneError = errors.phone;

  return (
    <Frame toast={toast} onToastDone={clearToast}>
      <div className="form-page stack-lg">
        {banner === 'saved' && (
          <div className="alert alert-success" role="status" tabIndex={-1} ref={bannerRef}>
            <strong>Changes saved.</strong> Your phone, address and emergency contact are up to date.
          </div>
        )}
        {banner === 'rejected' && (
          <div className="alert alert-danger" role="alert" tabIndex={-1} ref={bannerRef}>
            <strong>Nothing was saved.</strong> Fix the phone number below, then save again.
          </div>
        )}
        {banner === 'failed' && (
          <div className="alert alert-danger" role="alert" tabIndex={-1} ref={bannerRef}>
            <strong>We couldn't save your changes.</strong> Try again.
          </div>
        )}

        <section className="stack" aria-labelledby="hr-heading">
          <div className={styles.who}>
            <span className="avatar" aria-hidden="true">
              {initials(profile.name)}
            </span>
            <div>
              <strong>{profile.name}</strong>
              <br />
              <span className={styles.muted}>
                {profile.job_title}, {profile.department}
              </span>
            </div>
          </div>
          <h3 id="hr-heading" className={styles.sectionTitle}>
            Managed by HR <span className="badge badge-info">Read-only</span>
          </h3>
          <p className={`${styles.muted} ${styles.flush}`}>Ask HR if one of these is wrong. You can't change them here.</p>
          <div className="grid-2">
            <ReadOnlyField id="hr-name" label="Name" value={profile.name} />
            <ReadOnlyField id="hr-email" label="Work email" value={profile.work_email} />
            <ReadOnlyField id="hr-dept" label="Department" value={profile.department} />
            <ReadOnlyField id="hr-title" label="Job title" value={profile.job_title} />
            <ReadOnlyField id="hr-mgr" label="Manager" value={profile.manager ?? ''} />
            <ReadOnlyField id="hr-start" label="Start date" value={formatDate(profile.start_date)} />
            <ReadOnlyField id="hr-status" label="Status" value={profile.status} />
            <ReadOnlyField id="hr-dob" label="Date of birth" value={formatDate(profile.date_of_birth)} />
          </div>
        </section>

        <form className="form-section" noValidate aria-labelledby="contact-heading" onSubmit={save}>
          <h3 id="contact-heading" className={styles.sectionTitle}>
            Contact details
          </h3>
          <div className="field">
            <label htmlFor="phone">Phone number (required)</label>
            <input
              className={`input ${phoneError ? 'is-invalid' : ''}`}
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={values.phone}
              onChange={(event) => setValue('phone', event.target.value)}
              ref={phoneRef}
              aria-invalid={phoneError ? true : undefined}
              aria-describedby={phoneError ? 'phone-error' : undefined}
            />
            {phoneError && (
              <span className="field-error" id="phone-error" role="alert">
                {phoneError}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="address">Home address</label>
            <textarea
              className="textarea"
              id="address"
              name="address"
              autoComplete="street-address"
              value={values.address}
              onChange={(event) => setValue('address', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="emergency">Emergency contact</label>
            <input
              className="input"
              id="emergency"
              name="emergency_contact"
              value={values.emergency_contact}
              onChange={(event) => setValue('emergency_contact', event.target.value)}
              aria-describedby="emergency-hint"
            />
            <span className="field-hint" id="emergency-hint">
              Name, relationship and phone number.
            </span>
          </div>
          <div className="cluster">
            <button className="btn btn-primary" type="submit">
              Save changes
            </button>
            <button className="btn btn-ghost" type="button" onClick={discard}>
              Discard changes
            </button>
          </div>
        </form>

        <section className="form-section">
          {passwordMode === 'closed' && (
            <div className="cluster cluster-between">
              <div>
                <h3 className={styles.sectionTitle}>Password</h3>
                <span className={styles.muted}>Change the password you use to sign in.</span>
              </div>
              <button className="btn btn-secondary" type="button" onClick={openPassword}>
                Change password
              </button>
            </div>
          )}
          {passwordMode === 'done' && (
            <>
              <h3 className={styles.sectionTitle}>Password</h3>
              <div className="alert alert-success" role="status" tabIndex={-1} ref={passwordRef}>
                <strong>Password changed.</strong> Use the new password next time you sign in.
              </div>
              <div>
                <button className="btn btn-secondary" type="button" onClick={openPassword}>
                  Change password again
                </button>
              </div>
            </>
          )}
          {passwordMode === 'open' && (
            <form className={`stack ${styles.passwordForm}`} noValidate onSubmit={submitPassword}>
              <h3 className={styles.sectionTitle}>Change password</h3>
              {passwordFailed && (
                <div className="alert alert-danger" role="alert">
                  <strong>We couldn't change your password.</strong> Try again.
                </div>
              )}
              <div className="field">
                <label htmlFor="pw-current">Current password</label>
                <input
                  className={`input ${passwordErrors.current_password ? 'is-invalid' : ''}`}
                  id="pw-current"
                  type="password"
                  autoComplete="current-password"
                  value={passwords.current}
                  onChange={(event) => setPasswords({ ...passwords, current: event.target.value })}
                  ref={currentRef}
                  aria-invalid={passwordErrors.current_password ? true : undefined}
                  aria-describedby={passwordErrors.current_password ? 'pw-current-error' : undefined}
                />
                {passwordErrors.current_password && (
                  <span className="field-error" id="pw-current-error" role="alert">
                    {passwordErrors.current_password}
                  </span>
                )}
              </div>
              <div className="field">
                <label htmlFor="pw-new">New password</label>
                <input
                  className={`input ${passwordErrors.new_password ? 'is-invalid' : ''}`}
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  value={passwords.next}
                  onChange={(event) => setPasswords({ ...passwords, next: event.target.value })}
                  ref={newRef}
                  aria-invalid={passwordErrors.new_password ? true : undefined}
                  aria-describedby={passwordErrors.new_password ? 'pw-new-hint pw-new-error' : 'pw-new-hint'}
                />
                <span className="field-hint" id="pw-new-hint">
                  At least 12 characters, with upper and lower case letters and a number.
                </span>
                {passwordErrors.new_password && (
                  <span className="field-error" id="pw-new-error" role="alert">
                    {passwordErrors.new_password}
                  </span>
                )}
              </div>
              <div className="field">
                <label htmlFor="pw-confirm">Confirm new password</label>
                <input
                  className={`input ${passwordErrors.confirm ? 'is-invalid' : ''}`}
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={passwords.confirm}
                  onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })}
                  ref={confirmRef}
                  aria-invalid={passwordErrors.confirm ? true : undefined}
                  aria-describedby={passwordErrors.confirm ? 'pw-confirm-error' : undefined}
                />
                {passwordErrors.confirm && (
                  <span className="field-error" id="pw-confirm-error" role="alert">
                    {passwordErrors.confirm}
                  </span>
                )}
              </div>
              <div className="cluster">
                <button className="btn btn-primary" type="submit">
                  Change password
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => setPasswordMode('closed')}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </Frame>
  );
}

function Frame({ children, toast, onToastDone }: { children: React.ReactNode; toast: string; onToastDone: () => void }) {
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>My profile</h2>
          <span className={styles.muted}>Your details as HR holds them. You can update how we reach you.</span>
        </div>
        <div className="page-actions">
          <Link className="btn btn-secondary" to="/">
            Back to home
          </Link>
        </div>
      </div>
      <div className="page-body">{children}</div>
      <Toast message={toast} onDone={onToastDone} />
    </div>
  );
}
