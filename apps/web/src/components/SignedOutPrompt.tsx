import Icon from './Icon';
import styles from './SignedOutPrompt.module.css';

export default function SignedOutPrompt({ onSignIn }: { onSignIn: () => void }) {
  return (
    <main className={styles.page}>
      <div className={`card stack ${styles.card}`}>
        <div className={styles.illus} aria-hidden="true">
          <Icon name="user" large />
        </div>
        <h1 className={styles.title}>Sign in to see test runs</h1>
        <p className={styles.muted}>Runs and their results are only shown to signed-in team members.</p>
        <button className="btn btn-primary btn-lg" type="button" onClick={onSignIn}>
          Go to sign in
        </button>
      </div>
    </main>
  );
}
