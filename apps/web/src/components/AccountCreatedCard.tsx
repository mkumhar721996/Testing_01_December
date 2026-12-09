import { useState } from 'react';
import { resendVerification } from '../api/auth';
import Icon from './Icon';
import styles from '../pages/AuthCard.module.css';

export default function AccountCreatedCard({
  email,
  onSignIn,
}: {
  email: string;
  onSignIn: () => void;
}) {
  const [resent, setResent] = useState(false);

  async function resend() {
    await resendVerification({ email }).catch(() => undefined);
    setResent(true);
  }

  return (
    <section className={`card stack ${styles.single}`}>
      <h2 className="text-xl">Account created</h2>
      <div className="alert alert-success" role="status">
        <Icon name="check" />
        <p>
          We sent a verification link to <strong>{email}</strong>. Open it to verify your email
          address before you place an order.
        </p>
      </div>
      {resent && <p role="status">A new verification link is on its way.</p>}
      <div className={styles.row}>
        <button type="button" className="btn btn-secondary" onClick={resend}>
          Send the link again
        </button>
        <button type="button" className="btn btn-primary" onClick={onSignIn}>
          Go to sign in
        </button>
      </div>
    </section>
  );
}
