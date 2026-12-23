import styles from './App.module.css';
import CategoriesPage from './pages/CategoriesPage';

export default function App() {
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>comp_web_app</h1>
      <CategoriesPage />
    </main>
  );
}
