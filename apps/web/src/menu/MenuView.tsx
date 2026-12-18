import { useEffect, useRef, useState } from 'react';
import icons from '../../design/icons.svg?url';
import MenuSearch from './MenuSearch';
import styles from './MenuSearch.module.css';
import { useMenuSearch } from './useMenuSearch';

const TOAST_MS = 3000;

function plural(n: number) {
  return `${n} ${n === 1 ? 'item' : 'items'}`;
}

function LoadingSkeleton() {
  return (
    <div className="stack" aria-busy="true">
      <span className="skeleton" style={{ width: '100%', height: 'var(--control-height-lg)' }} />
      <div className="cluster">
        <span className="skeleton" style={{ width: '5rem' }} />
        <span className="skeleton" style={{ width: '6rem' }} />
        <span className="skeleton" style={{ width: '5rem' }} />
      </div>
      <div className="card card-flush">
        {[0, 1, 2].map((row) => (
          <div key={row} className={styles.custItem}>
            <span className="skeleton" style={{ width: '12rem' }} />
            <span className="skeleton" style={{ width: '20rem', maxWidth: '100%' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MenuView() {
  const { term, category, categories, setTerm, setCategory, clear, state, items, retry } =
    useMenuSearch();
  const inputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleClear = () => {
    clear();
    inputRef.current?.focus();
    setToast('Search cleared');
  };

  const trimmed = term.trim();
  const scope =
    category === 'all' ? 'all categories' : (categories.find((c) => c.id === category)?.name ?? '');
  const groups = categories
    .map((c) => ({ category: c, items: items.filter((i) => i.category_id === c.id) }))
    .filter((g) => g.items.length > 0);

  let countText = '';
  if (state === 'ready') {
    countText = items.length
      ? trimmed
        ? `${plural(items.length)} ${items.length === 1 ? 'matches' : 'match'} “${trimmed}” in ${scope}.`
        : `${plural(items.length)} in ${scope}.`
      : `No items match “${trimmed}” in ${scope}.`;
  }

  return (
    <section className={`page ${styles.pagePad}`}>
      <div className="page-header">
        <div className="page-title">
          <h1>Menu</h1>
          <p className="text-muted">Search by dish name or description, or pick a category.</p>
        </div>
      </div>

      {state === 'loading' ? (
        <LoadingSkeleton />
      ) : (
        <div className="stack">
          <MenuSearch
            term={term}
            onTermChange={setTerm}
            onClear={handleClear}
            categories={categories}
            category={category}
            onCategoryChange={setCategory}
            inputRef={inputRef}
          />
          <p className={styles.resultCount} role="status" aria-live="polite">
            {countText}
          </p>

          {state === 'error' && (
            <div className="alert alert-danger" role="alert">
              <svg className="icon" aria-hidden="true">
                <use href={`${icons}#i-flag`} />
              </svg>
              <div className="stack stack-sm">
                <strong>We couldn&apos;t search the menu</strong>
                <p>Your search is still in the box. Check your connection and try again.</p>
                <div>
                  <button type="button" className="btn btn-secondary" onClick={retry}>
                    Try again
                  </button>
                </div>
              </div>
            </div>
          )}

          {state === 'ready' && items.length === 0 && (
            <div className="empty-state card">
              <h3>No items match “{trimmed}”</h3>
              <p>
                Nothing in {scope} has that in its name or description. Check the spelling, try a
                shorter word, or clear the search to see the full list.
              </p>
              <button type="button" className="btn btn-primary" onClick={handleClear}>
                Clear search
              </button>
            </div>
          )}

          {state === 'ready' && items.length > 0 && (
            <div className="stack stack-lg">
              {groups.map((g) => (
                <section
                  key={g.category.id}
                  className="stack stack-sm"
                  aria-labelledby={`menu-cat-${g.category.id}`}
                >
                  <h2 className={styles.catHeading} id={`menu-cat-${g.category.id}`}>
                    {g.category.name}
                  </h2>
                  <div className="card card-flush">
                    {g.items.map((i) => (
                      <div key={i.id} className={styles.custItem}>
                        <span className={styles.itemName}>{i.name}</span>
                        <span className={styles.itemDesc}>{i.description}</span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </section>
  );
}
