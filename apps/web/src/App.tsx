import { useEffect } from 'react';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HomePage from './pages/HomePage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignInPage from './pages/SignInPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import VerifyRequiredPage from './pages/VerifyRequiredPage';
import { usePath } from './routes';

export default function App() {
  const path = usePath();
  const redirect = path === '/' || !KNOWN.includes(path);

  useEffect(() => {
    if (redirect) {
      window.history.replaceState({}, '', '/sign-in');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, [redirect]);

  switch (redirect ? '/sign-in' : path) {
    case '/home':
      return <HomePage />;
    case '/forgot-password':
      return <ForgotPasswordPage />;
    case '/reset-password':
      return <ResetPasswordPage />;
    case '/verify-email':
      return <VerifyEmailPage />;
    case '/verify-email/required':
      return <VerifyRequiredPage />;
    default:
      return <SignInPage />;
  }
}

const KNOWN = [
  '/sign-in',
  '/home',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/verify-email/required',
];
