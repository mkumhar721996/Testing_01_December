import { getMe } from '../api/auth';
import { ApiError } from '../api/client';
import { navigate } from '../routes';

/** Call before placing an order; false means the customer was sent elsewhere. */
export async function ensureCanOrder(): Promise<boolean> {
  try {
    const me = await getMe();
    if (!me.emailVerified) {
      navigate('/verify-email/required');
      return false;
    }
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      navigate(
        error.code === 'session_expired' ? '/sign-in?reason=expired' : '/sign-in?reason=order',
      );
      return false;
    }
    throw error;
  }
}
