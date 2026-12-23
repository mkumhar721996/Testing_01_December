import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './auth';
import AppShell from './components/AppShell';
import SignedOutPrompt from './components/SignedOutPrompt';
import MembersScreen from './screens/MembersScreen';
import RunsScreen from './screens/RunsScreen';
import SetPasswordScreen from './screens/SetPasswordScreen';
import SignInScreen from './screens/SignInScreen';

function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((href: string, replace = false) => {
    if (replace) window.history.replaceState({}, '', href);
    else window.history.pushState({}, '', href);
    setPath(window.location.pathname);
  }, []);
  return { path, navigate };
}

const TITLES: Record<string, string> = {
  '/sign-in': 'Sign in',
  '/set-password': 'Set your password',
  '/runs': 'Runs',
  '/members': 'Team members',
  '/runs/new': 'New run',
};

function Routes() {
  const { state, signOut } = useAuth();
  const { path, navigate } = usePath();
  const firstRender = useRef(true);
  const title = TITLES[path === '/' ? '/runs' : path] ?? 'Dashboard';

  useEffect(() => {
    document.title = `${title} – Test Run Dashboard`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const heading = document.querySelector<HTMLElement>('main h2, main h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }, [title, state.status]);

  useEffect(() => {
    if (state.status === 'signedIn' && !['/', '/runs', '/members', '/runs/new', '/set-password'].includes(path)) {
      navigate('/runs', true);
    }
  }, [state.status, path, navigate]);

  if (path === '/set-password') return <SetPasswordScreen onSignIn={() => navigate('/sign-in')} />;
  if (state.status === 'loading') return null;

  if (state.status === 'signedOut') {
    if (path === '/' || path === '/runs' || path === '/members' || path === '/runs/new') {
      return <SignedOutPrompt onSignIn={() => navigate('/sign-in')} />;
    }
    return <SignInScreen onSignedIn={() => navigate('/runs')} />;
  }

  const page = path === '/' ? '/runs' : path;
  return (
    <AppShell
      user={state.user}
      path={page}
      onNavigate={navigate}
      onSignOut={async () => {
        await signOut();
        navigate('/sign-in');
      }}
    >
      {page === '/members' ? (
        <MembersScreen />
      ) : page === '/runs/new' ? (
        <div className="page-title">
          <h2>New run</h2>
          <p>Starting a run is coming soon.</p>
        </div>
      ) : (
        <RunsScreen onNewRun={() => navigate('/runs/new')} />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}
