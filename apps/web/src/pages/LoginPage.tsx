import { useRef, useState } from 'react';
import { signInWithFacebook as defaultSignIn, type SignedInUser } from '../auth/api';
import { startFacebookLogin as defaultStart, type FacebookResult } from '../auth/facebook';
import styles from './LoginPage.module.css';

type Props = {
  startFacebookLogin?: () => Promise<FacebookResult>;
  signInWithFacebook?: (accessToken: string) => Promise<SignedInUser>;
  onSignedIn: (user: SignedInUser) => void;
};

function FacebookIcon() {
  return (
    <svg className="icon" aria-hidden="true">
      <use href="#i-user" />
    </svg>
  );
}

export default function LoginPage({
  startFacebookLogin = defaultStart,
  signInWithFacebook = defaultSignIn,
  onSignedIn,
}: Props) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const loginTitle = useRef<HTMLHeadingElement>(null);
  const registrationTitle = useRef<HTMLHeadingElement>(null);

  async function continueWithFacebook() {
    setPending(true);
    setFailed(false);
    try {
      const result = await startFacebookLogin();
      if (result.status !== 'connected') {
        setFailed(true);
        return;
      }
      onSignedIn(await signInWithFacebook(result.accessToken));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.brand}>Acme</h1>
        <span className={styles.muted}>
          Already have an account?{' '}
          <button type="button" className={styles.link} onClick={() => loginTitle.current?.focus()}>
            Sign in
          </button>
        </span>
      </header>

      <main className={styles.body}>
        {failed && (
          <div className="alert alert-danger" role="alert">
            We couldn't sign you in with Facebook. Try again.
          </div>
        )}

        <section className={`card ${styles.card} stack`}>
          <h2 ref={loginTitle} tabIndex={-1}>
            Sign in to Acme
          </h2>
          <p className={styles.muted}>
            Continue with your Facebook account, or create a new account.
          </p>

          <button
            type="button"
            className={`btn btn-primary btn-lg ${styles.wide}`}
            disabled={pending}
            onClick={continueWithFacebook}
          >
            <FacebookIcon /> Continue with Facebook
          </button>

          <div className={styles.or}>or</div>

          <button
            type="button"
            className={`btn btn-secondary btn-lg ${styles.wide}`}
            onClick={() => registrationTitle.current?.focus()}
          >
            Create an account with Facebook
          </button>

          <p className="field-hint">
            By continuing you agree to the Terms of Service and Privacy Policy.
          </p>
        </section>

        <section className={`card ${styles.card} stack`}>
          <h2 ref={registrationTitle} tabIndex={-1}>
            Create your account
          </h2>
          <p className={styles.muted}>Use Facebook to sign up.</p>

          <button
            type="button"
            className={`btn btn-secondary btn-lg ${styles.wide}`}
            disabled={pending}
            onClick={continueWithFacebook}
          >
            <FacebookIcon /> Sign up with Facebook
          </button>

          <button
            type="button"
            className={`btn btn-secondary ${styles.wide}`}
            onClick={() => loginTitle.current?.focus()}
          >
            Back to sign in
          </button>
        </section>
      </main>
    </div>
  );
}
