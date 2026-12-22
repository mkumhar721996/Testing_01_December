import { useCallback, useState } from 'react';
import { signOut } from './api';
import AppHome from './screens/AppHome';
import ResetRequest from './screens/ResetRequest';
import SetNewPassword from './screens/SetNewPassword';
import SignIn, { type Notice } from './screens/SignIn';

type Route =
  | { name: 'home' }
  | { name: 'sign-in' }
  | { name: 'reset' }
  | { name: 'set-password'; token: string };

function routeFor(path: string): Route {
  const reset = path.match(/^\/reset\/([^/]+)$/);
  if (reset) return { name: 'set-password', token: decodeURIComponent(reset[1]) };
  if (path === '/reset') return { name: 'reset' };
  if (path === '/sign-in') return { name: 'sign-in' };
  return { name: 'home' };
}

const NOTICES: Record<string, Notice> = {
  session_expired: 'session-expired',
  missing: 'login-required',
};

export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFor(window.location.pathname));
  const [notice, setNotice] = useState<Notice | null>(null);

  const go = useCallback((name: Route['name'], path: string) => {
    window.history.pushState({}, '', path);
    setRoute({ name } as Route);
  }, []);

  const toSignIn = useCallback(
    (next: Notice | null) => {
      setNotice(next);
      go('sign-in', '/sign-in');
    },
    [go],
  );

  const onUnauthorized = useCallback(
    (code: string) => toSignIn(NOTICES[code] ?? null),
    [toSignIn],
  );

  async function onSignOut() {
    await signOut();
    toSignIn('signed-out');
  }

  switch (route.name) {
    case 'reset':
      return <ResetRequest onBack={() => toSignIn(null)} />;
    case 'set-password':
      return (
        <SetNewPassword
          token={route.token}
          onSignIn={() => toSignIn(null)}
          onRequestNew={() => go('reset', '/reset')}
        />
      );
    case 'sign-in':
      return (
        <SignIn
          notice={notice}
          onSignedIn={() => go('home', '/')}
          onForgot={() => go('reset', '/reset')}
        />
      );
    default:
      return <AppHome onSignOut={onSignOut} onUnauthorized={onUnauthorized} />;
  }
}
