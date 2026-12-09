import { useEffect, useState } from 'react';
import { resendVerification, verifyEmail } from '../api/auth';
import { ApiError } from '../api/client';
import CenteredCard from '../components/CenteredCard';
import Icon from '../components/Icon';
import { navigate, queryParam } from '../routes';

type State = 'checking' | 'verified' | 'expired' | 'used' | 'error';

export default function VerifyEmailPage() {
  const token = queryParam('token') ?? '';
  const [state, setState] = useState<State>('checking');
  const [resent, setResent] = useState(false);

  useEffect(() => {
    verifyEmail(token).then(
      () => setState('verified'),
      (failure) => {
        if (failure instanceof ApiError && failure.code === 'link_expired') setState('expired');
        else if (failure instanceof ApiError && (failure.code === 'link_used' || failure.status === 404)) {
          setState('used');
        } else setState('error');
      },
    );
  }, [token]);

  async function resend() {
    await resendVerification({ token }).catch(() => undefined);
    setResent(true);
  }

  if (state === 'checking') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Verifying your email address</h1>
        <div className="skeleton" style={{ height: 'var(--control-height-lg)' }} />
      </CenteredCard>
    );
  }
  if (state === 'verified') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Email address verified</h1>
        <p>
          <span className="badge badge-success">Verified</span>
        </p>
        <p>You can now place orders.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/home')}>
          Go to home
        </button>
      </CenteredCard>
    );
  }
  if (state === 'error') {
    return (
      <CenteredCard>
        <h1 className="text-2xl">Verify your email address</h1>
        <div className="alert alert-danger" role="alert">
          <Icon name="flag" />
          <p>We couldn&apos;t check this link. Try again.</p>
        </div>
      </CenteredCard>
    );
  }
  return (
    <CenteredCard>
      <h1 className="text-2xl">
        {state === 'expired'
          ? 'This verification link has expired'
          : 'This verification link was already used'}
      </h1>
      <p>Send a new link and we will email it to you.</p>
      {resent && <p role="status">A new verification link is on its way.</p>}
      <button type="button" className="btn btn-primary" onClick={resend}>
        Send a new verification link
      </button>
    </CenteredCard>
  );
}
