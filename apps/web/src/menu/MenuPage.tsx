import { useCallback, useEffect, useState } from 'react';
import { fetchMenu } from './api';
import CategoryChips from './CategoryChips';
import MenuSection from './MenuSection';
import MenuSkeleton from './MenuSkeleton';
import styles from './MenuPage.module.css';
import type { Menu } from './types';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; menu: Menu };

export default function MenuPage() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchMenu(controller.signal)
      .then((menu) => setState({ kind: 'ready', menu }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const menu = state.kind === 'ready' ? state.menu : null;
  const categories = menu?.categories.filter((c) => c.items.length > 0) ?? [];
  const dishCount = categories.reduce((sum, c) => sum + c.items.length, 0);

  return (
    <>
      <header className={styles.header}>
        <span className={styles.brand}>Our menu</span>
      </header>
      <main className={styles.wrap}>
        <div className="page">
          <div className="page-header">
            <div className="page-title">
              <h1 className={styles.title}>Menu</h1>
              {categories.length > 0 && (
                <span className="field-hint" role="status">
                  {dishCount} {dishCount === 1 ? 'dish' : 'dishes'} in {categories.length}{' '}
                  {categories.length === 1 ? 'category' : 'categories'}
                </span>
              )}
            </div>
          </div>
          <div className="page-body">
            {state.kind === 'loading' && <MenuSkeleton />}
            {state.kind === 'error' && (
              <div className="alert alert-danger" role="alert">
                <div className="stack stack-sm">
                  <strong>We couldn't load the menu</strong>
                  <span>Something went wrong on our side. Check your connection and try again.</span>
                  <div>
                    <button type="button" className="btn btn-secondary" onClick={reload}>
                      Try again
                    </button>
                  </div>
                </div>
              </div>
            )}
            {menu && categories.length === 0 && (
              <div className="empty-state">
                <h2 className={styles.emptyTitle}>The menu isn't published yet</h2>
                <p className={styles.emptyText}>
                  There are no dishes to show right now. Please check back soon, or ask the
                  restaurant for today's dishes.
                </p>
                <button type="button" className="btn btn-secondary" onClick={reload}>
                  Reload the menu
                </button>
              </div>
            )}
            {menu && categories.length > 0 && (
              <div>
                <CategoryChips categories={categories} />
                <div className={`stack stack-lg ${styles.sections}`}>
                  {categories.map((category) => (
                    <MenuSection key={category.id} category={category} currency={menu.currency} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
