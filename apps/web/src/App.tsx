import styles from './App.module.css';
import ItemDetailPage from './menu/ItemDetailPage';

export default function App() {
  const match = /^\/items\/(\d+)\/?$/.exec(window.location.pathname);
  if (match) return <ItemDetailPage itemId={Number(match[1])} />;

  return (
    <main className={styles.app}>
      <h1 className={styles.title}>comp_web_app</h1>
    </main>
  );
}
