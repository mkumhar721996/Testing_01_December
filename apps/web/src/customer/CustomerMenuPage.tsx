import { useCallback, useEffect, useState } from 'react';
import { fetchCustomerMenu, type CustomerMenu } from '../api/menu';
import { Icon } from '../components/Icon';
import { OptionList } from '../components/OptionList';
import { formatMoney } from '../lib/money';
import { navigate } from '../navigate';
import styles from './CustomerMenu.module.css';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; menu: CustomerMenu };

export default function CustomerMenuPage() {
  const [state, setState] = useState<State>({ status: 'loading' });

  // Fetched on every mount, so staff changes show on the next visit.
  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', menu: await fetchCustomerMenu() });
    } catch {
      setState({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  let body;
  if (state.status === 'loading') {
    body = (
      <div className="stack" aria-busy="true">
        <p role="status" className="sr-only">
          Loading menu
        </p>
        <span className={`skeleton ${styles['skeleton-line']}`} />
        <div className="card card-flush">
          {[0, 1, 2].map((i) => (
            <div className={styles['cust-item']} key={i}>
              <span className={`skeleton ${styles['skeleton-line']}`} />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (state.status === 'error') {
    body = (
      <div className="alert alert-danger" role="alert">
        <Icon name="flag" />
        <div className="stack stack-sm">
          <strong>We couldn&apos;t load the menu</strong>
          <p>Check your connection and try again.</p>
          <div>
            <button type="button" className="btn btn-secondary" onClick={() => void load()}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  } else if (!state.menu.items.length) {
    body = (
      <div className="empty-state card">
        <h3>The menu is empty right now</h3>
        <p>Nothing is listed at the moment. Please check back soon.</p>
      </div>
    );
  } else {
    const { menu } = state;
    body = (
      <div className="stack stack-lg">
        {menu.categories.map((c) => {
          const items = menu.items.filter((i) => i.category_id === c.id);
          if (!items.length) return null;
          return (
            <section key={c.id} className="stack stack-sm" aria-labelledby={`ch-${c.id}`}>
              <h2 id={`ch-${c.id}`}>{c.name}</h2>
              <div className="card card-flush">
                {items.map((i) => (
                  <div
                    key={i.id}
                    className={`${styles['cust-item']} ${i.sold_out ? styles['is-soldout'] : ''}`}
                  >
                    <div className={styles['item-text']}>
                      <span className={styles['menu-item-name']}>{i.name}</span>
                      <span className={styles['menu-item-desc']}>{i.description}</span>
                      <OptionList
                        itemName={i.name}
                        options={i.options}
                        listClass={styles['opt-list']}
                        deltaClass={styles.delta}
                      />
                    </div>
                    <div className={styles['cust-side']}>
                      {i.sold_out && <span className="badge badge-danger">Sold out</span>}
                      <span className={styles.price}>{formatMoney(i.price)}</span>
                      <button
                        type="button"
                        className={`btn ${i.sold_out ? 'btn-secondary' : 'btn-primary'}`}
                        disabled={i.sold_out}
                        aria-label={i.sold_out ? `Add ${i.name} (sold out)` : `Add ${i.name}`}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`page ${styles['page-pad']}`}>
      <div className="page-header">
        <div className="page-title">
          <h1>Customer menu</h1>
          <p className="text-muted">
            What customers see right now. Hidden items and categories are left out.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/staff/menu')}
          >
            Menu management
          </button>
        </div>
      </div>
      {body}
    </div>
  );
}
