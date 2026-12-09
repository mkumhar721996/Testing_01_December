import { useState } from 'react';
import { getMe, resendVerification } from '../api/auth';
import CenteredCard from '../components/CenteredCard';
import { navigate } from '../routes';

export default function VerifyRequiredPage() {
  const [resent, setResent] = useState(false);

  async function resend() {
    try {
      const me = await getMe();
      await resendVerification({ email: me.email });
      setResent(true);
    } catch {
      // A session_expired response already redirects to Sign in.
    }
  }

  return (
    <CenteredCard>
      <h1 className="text-2xl">Verify your email to order</h1>
      <p>Your order has not been placed.</p>
      <p className="text-muted">Open the verification link we emailed you, then place your order again.</p>
      {resent && <p role="status">A new verification link is on its way.</p>}
      <div className="cluster">
        <button type="button" className="btn btn-primary" onClick={resend}>
          Send a new verification link
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/home')}>
          Back to menu
        </button>
      </div>
    </CenteredCard>
  );
}
