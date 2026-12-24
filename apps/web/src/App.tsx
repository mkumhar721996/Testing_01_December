import styles from './App.module.css';
import HrDashboardPage from './pages/HrDashboardPage';

export default function App() {
  if (window.location.pathname === '/hr') {
    return <HrDashboardPage />;
  }
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>comp_web_app</h1>
    </main>
  );
}
