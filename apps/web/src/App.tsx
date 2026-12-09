import { useEffect, useState } from 'react';
import styles from './App.module.css';
import { EditEmployeePage, NewEmployeePage } from './EmployeeEditPages';
import EmployeeRecordPage from './EmployeeRecordPage';
import SignInPage from './SignInPage';

function View({ hash }: { hash: string }) {
  const path = hash.replace(/^#/, '').split('?')[0];
  if (path === '/sign-in') return <SignInPage />;
  if (path === '/employees/new') return <NewEmployeePage />;
  const edit = path.match(/^\/employees\/(\d+)\/edit$/);
  if (edit) return <EditEmployeePage id={Number(edit[1])} />;
  const record = path.match(/^\/employees\/(\d+)$/);
  if (record) return <EmployeeRecordPage id={Number(record[1])} />;
  return <h1 className={styles.title}>comp_web_app</h1>;
}

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return (
    <main className={`${styles.app} container container-md`}>
      <View hash={hash} />
    </main>
  );
}
