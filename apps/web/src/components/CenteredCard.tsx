import type { ReactNode } from 'react';
import SiteHeader from './SiteHeader';
import styles from '../pages/AuthCard.module.css';

export default function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className={styles.centered}>
        <section className="card stack">{children}</section>
      </main>
    </>
  );
}
