import { navigate } from '../routes';
import Icon from './Icon';
import styles from '../pages/AuthCard.module.css';

export default function PausedCard({ onBack }: { onBack: () => void }) {
  return (
    <section className={`card stack ${styles.single}`}>
      <h2 className="text-xl">Sign-in is paused</h2>
      <div className="alert alert-warning" role="status">
        <Icon name="clock" />
        <p>
          There have been too many sign-in attempts. Wait 15 minutes and try again, or reset your
          password.
        </p>
      </div>
      <div className={styles.row}>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/forgot-password')}>
          Reset password
        </button>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          Back to sign in
        </button>
      </div>
    </section>
  );
}
