import { Link } from 'react-router-dom';
import styles from './StubPage.module.css';

export default function StubPage({ title, epic }: { title: string; epic: string }) {
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>{title}</h2>
        </div>
      </div>
      <div className={`page-body ${styles.stub}`}>
        <div className="alert alert-info">This screen is built in the {epic} epic.</div>
        <div>
          <Link className="btn btn-secondary" to="/">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
