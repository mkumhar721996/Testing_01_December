import { useEffect, useState } from 'react';
import iconSprite from '../design/icons.svg?raw';
import type { SignedInUser } from './auth/api';
import type { FacebookResult } from './auth/facebook';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';

type Props = {
  login?: {
    startFacebookLogin?: () => Promise<FacebookResult>;
    signInWithFacebook?: (accessToken: string) => Promise<SignedInUser>;
  };
};

export default function App({ login }: Props) {
  const [path, setPath] = useState(window.location.pathname);
  const [user, setUser] = useState<SignedInUser | null>(null);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function signedIn(signedInUser: SignedInUser) {
    setUser(signedInUser);
    window.history.pushState({}, '', '/home');
    setPath('/home');
  }

  return (
    <>
      <div hidden dangerouslySetInnerHTML={{ __html: iconSprite }} />
      {path === '/home' ? <HomePage user={user} /> : <LoginPage {...login} onSignedIn={signedIn} />}
    </>
  );
}
