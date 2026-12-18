import styles from './App.module.css';
import EmployeeDocuments from './documents/EmployeeDocuments';

export default function App() {
  const match = window.location.pathname.match(/^\/employees\/(\d+)\/?$/);
  if (match) {
    return (
      <main className="page">
        <div className="page-body">
          <EmployeeDocuments employeeId={Number(match[1])} />
        </div>
      </main>
    );
  }
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>comp_web_app</h1>
    </main>
  );
}
