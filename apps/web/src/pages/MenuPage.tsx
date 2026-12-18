import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { fetchMenu, type Menu, type MenuItem } from '../api/menu';
import { useCart } from '../cart/CartProvider';
import CartPill from '../components/CartPill';
import CategoryNav from '../components/CategoryNav';
import Icon from '../components/Icon';
import MenuSection from '../components/MenuSection';
import OptionsDrawer from '../components/OptionsDrawer';
import styles from './MenuPage.module.css';

const RESTAURANT_NAME = 'Olive & Ember';
const TOAST_MS = 4000;

type Status = 'loading' | 'ready' | 'error';

export default function MenuPage() {
  const cart = useCart();
  const [status, setStatus] = useState<Status>('loading');
  const [menu, setMenu] = useState<Menu | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [optionsItem, setOptionsItem] = useState<MenuItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controller.current?.abort();
    const ctl = new AbortController();
    controller.current = ctl;
    setRefreshing(true);
    try {
      const next = await fetchMenu(ctl.signal);
      if (ctl.signal.aborted) return;
      setMenu(next);
      setUpdatedAt(new Date());
      setStatus('ready');
    } catch {
      if (ctl.signal.aborted) return;
      setStatus('error');
    } finally {
      if (!ctl.signal.aborted) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      controller.current?.abort();
    };
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const retry = () => {
    setStatus('loading');
    load();
  };

  const add = (item: MenuItem) => {
    if (item.option_groups.length) {
      setOptionsItem(item);
      return;
    }
    cart.add(item.price_cents);
    setToast(`${item.name} added to cart`);
  };

  const addConfigured = (item: MenuItem, unitPriceCents: number) => {
    cart.add(unitPriceCents);
    setToast(`${item.name} added to cart`);
  };

  const closeOptions = useCallback(() => setOptionsItem(null), []);

  const categories = menu?.categories ?? [];

  return (
    <>
      <header className={styles.siteHeader}>
        <div className={`container ${styles.siteHeaderInner}`}>
          <span className={styles.brand}>{RESTAURANT_NAME}</span>
          <span className={styles.spacer} />
          <CartPill onPress={() => setToast('The cart and checkout are part of the next step')} />
        </div>
      </header>

      <main className={`container page ${styles.page}`}>
        <div className="page-header">
          <div className="page-title">
            <h1>Menu</h1>
            <p className="text-muted">Order for pickup. No account needed.</p>
          </div>
          <div className="page-actions">
            {updatedAt && (
              <span className={`text-sm text-muted ${styles.fresh}`}>
                Menu updated {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={refreshing}
              onClick={load}
            >
              Refresh menu
            </button>
          </div>
        </div>

        {status === 'loading' && <MenuSkeleton />}

        {status === 'error' && (
          <div className="alert alert-danger" role="alert">
            <Icon name="flag" />
            <div className="stack stack-sm">
              <strong>We couldn't load the menu</strong>
              <p>Your cart is safe. Check your connection and try again.</p>
              <div>
                <button type="button" className="btn btn-secondary" onClick={retry}>
                  Try again
                </button>
              </div>
            </div>
          </div>
        )}

        {status === 'ready' && categories.length === 0 && (
          <div className="empty-state card">
            <h3>The menu is empty right now</h3>
            <p>Nothing is listed at the moment. Check back soon, or call the restaurant to order.</p>
            <button type="button" className="btn btn-secondary" onClick={retry}>
              Check again
            </button>
          </div>
        )}

        {status === 'ready' && categories.length > 0 && (
          <div>
            <CategoryNav categories={categories} />
            <div className={`stack stack-lg ${styles.list}`}>
              {categories.map((category) => (
                <MenuSection
                  key={category.id}
                  category={category}
                  onAdd={add}
                  onSoldOutPress={(item) => setToast(`${item.name} is sold out and was not added`)}
                />
              ))}
            </div>
          </div>
        )}
      </main>

      {optionsItem && (
        <OptionsDrawer
          key={optionsItem.id}
          item={optionsItem}
          onClose={closeOptions}
          onAdd={addConfigured}
        />
      )}

      <div role="status">
        {toast && (
          <div className="toast">
            <span>{toast}</span>
          </div>
        )}
      </div>
    </>
  );
}

const VISUALLY_HIDDEN: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

function MenuSkeleton() {
  return (
    <div className="stack" aria-busy="true">
      <span role="status" style={VISUALLY_HIDDEN}>
        Loading the menu
      </span>
      <span className={`skeleton ${styles.skeletonTitle}`} />
      <div className="card card-flush">
        {[0, 1, 2].map((n) => (
          <div key={n} className={styles.skeletonRow}>
            <div className="stack stack-sm">
              <span className={`skeleton ${styles.skeletonName}`} />
              <span className={`skeleton ${styles.skeletonDesc}`} />
            </div>
            <span className={`skeleton ${styles.skeletonPrice}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
