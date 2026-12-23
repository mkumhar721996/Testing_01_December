import { useCallback, useEffect, useState } from 'react';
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
  const navigate = useCallback((href: string) => {
    window.history.pushState({}, '', href);
    setPath(window.location.pathname);
  }, []);
  return { path, navigate };
}

function Routes() {
  const { state, signOut } = useAuth();
  const { path, navigate } = usePath();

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
