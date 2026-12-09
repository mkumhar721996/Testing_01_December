import { useState } from 'react';
import AccountCreatedCard from '../components/AccountCreatedCard';
import PausedCard from '../components/PausedCard';
import RegisterPanel from '../components/RegisterPanel';
import SignInForm from '../components/SignInForm';
import SiteHeader from '../components/SiteHeader';
import styles from './AuthCard.module.css';

type View = { kind: 'default' } | { kind: 'paused' } | { kind: 'created'; email: string };

export default function SignInPage() {
  const [view, setView] = useState<View>({ kind: 'default' });
  const back = () => setView({ kind: 'default' });

  return (
    <>
      <SiteHeader />
      <main>
        <div className={styles.box}>
          <div className={styles.full}>
            <h1 className="text-3xl">Sign in</h1>
            <p className="text-muted">Sign in to place orders. An account is required to order.</p>
          </div>
          {view.kind === 'paused' && <PausedCard onBack={back} />}
          {view.kind === 'created' && <AccountCreatedCard email={view.email} onSignIn={back} />}
          {view.kind === 'default' && (
            <>
              <SignInForm onPaused={() => setView({ kind: 'paused' })} />
              <RegisterPanel onCreated={(email) => setView({ kind: 'created', email })} />
            </>
          )}
        </div>
      </main>
    </>
  );
}
