import styles from './App.module.css';
import MenuView from './menu/MenuView';

export default function App() {
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>comp_web_app</h1>
      <MenuView />
    </main>
  );
}
