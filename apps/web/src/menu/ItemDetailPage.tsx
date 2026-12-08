import { useCallback, useEffect, useState } from 'react';
import ItemDetail from './ItemDetail';
import styles from './ItemDetail.module.css';
import { fetchItem, ItemNotFoundError } from './api';
import type { ItemDetail as ItemDetailData } from './types';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not-found' }
  | { status: 'loaded'; item: ItemDetailData };

export default function ItemDetailPage({ itemId }: { itemId: number }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(() => {
    setState({ status: 'loading' });
    fetchItem(itemId).then(
      (item) => setState({ status: 'loaded', item }),
      (err) => setState({ status: err instanceof ItemNotFoundError ? 'not-found' : 'error' }),
    );
  }, [itemId]);

  useEffect(load, [load]);

  return (
    <main className="page">
      <header className="page-header">
        <a className="btn btn-ghost" href="/">
          Back to menu
        </a>
      </header>
      <div className="page-body">
        {state.status === 'loading' && (
          <div aria-busy="true">
            <p role="status">Loading dish details…</p>
            <div className={styles.detail}>
              <div className={styles.media}>
                <div className={`skeleton ${styles.skelMedia}`} />
                <div className={`skeleton ${styles.skelLine}`} />
                <div className={`skeleton ${styles.skelLine}`} />
              </div>
              <div className={styles.opts}>
                <div className={`skeleton ${styles.skelMedia}`} />
              </div>
            </div>
          </div>
        )}
        {state.status === 'error' && (
          <div className="alert alert-danger" role="alert">
            <p>We couldn't load this dish</p>
            <p>Something went wrong on our side. Check your connection and try again.</p>
            <button type="button" className="btn btn-secondary" onClick={load}>
              Try again
            </button>
          </div>
        )}
        {state.status === 'not-found' && (
          <div className="alert alert-danger" role="alert">
            <p>We couldn't find this dish</p>
            <p>It may have been removed from the menu. Go back to the menu to see what is available.</p>
          </div>
        )}
        {state.status === 'loaded' && <ItemDetail item={state.item} />}
      </div>
    </main>
  );
}
