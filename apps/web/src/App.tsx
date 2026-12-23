import AppShell from './components/AppShell';
import LiveRunsPage from './pages/LiveRunsPage';
import RunPage from './pages/RunPage';
import { useRoute } from './router';

export default function App() {
  const route = useRoute();
  return (
    <AppShell>
      {route.name === 'live-runs' && <LiveRunsPage />}
      {route.name === 'run' && <RunPage key={route.id} id={route.id} />}
      {route.name === 'not-found' && (
        <div className="card">
          <div className="empty-state">
            <h2>Page not found</h2>
            <p>This page does not exist yet.</p>
            <a className="btn btn-primary btn-lg" href="#/">
              Back to live runs
            </a>
          </div>
        </div>
      )}
    </AppShell>
  );
}
