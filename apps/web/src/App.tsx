import { useCallback, useEffect, useState } from 'react';
import CreateAccount from './screens/CreateAccount';
import Home from './screens/Home';
import SetFirstPassword from './screens/SetFirstPassword';
import SignIn from './screens/SignIn';
import SignUp from './screens/SignUp';

export default function App() {
  const [location, setLocation] = useState(() => ({
    path: window.location.pathname,
    search: window.location.search,
  }));
  const [justSignedUp, setJustSignedUp] = useState<string | null>(null);

  useEffect(() => {
    const onPop = () =>
      setLocation({ path: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState(null, '', path);
    setLocation({ path, search: '' });
  }, []);

  switch (location.path) {
    case '/sign-up':
      return (
        <SignUp
          onNavigate={navigate}
          onSignedUp={(email) => {
            setJustSignedUp(email);
            navigate('/sign-in');
          }}
        />
      );
    case '/set-password':
      return (
        <SetFirstPassword
          token={new URLSearchParams(location.search).get('token') ?? ''}
          onNavigate={navigate}
        />
      );
    case '/admin/accounts':
      return <CreateAccount onNavigate={navigate} />;
    case '/':
      return <Home onNavigate={navigate} />;
    default:
      return (
        <SignIn
          onNavigate={navigate}
          notice={justSignedUp !== null}
          initialEmail={justSignedUp ?? ''}
        />
      );
  }
}
