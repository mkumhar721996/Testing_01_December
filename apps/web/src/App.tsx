import styles from './App.module.css';
import StockDashboard from './StockDashboard';

export default function App() {
  return (
    <>
      <header className={styles.topbar}>
        <h1 className={styles.title}>Markets</h1>
      </header>
      <main className={styles.content}>
        <StockDashboard />
      </main>
    </>
  );
}
