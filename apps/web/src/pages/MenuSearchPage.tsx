import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import iconsUrl from '../../design/icons.svg?url';
import { searchMenu } from '../api/menuSearch';
import type { MenuSearchResult } from '../api/menuSearch';
import DishCard from '../components/DishCard';
import styles from './MenuSearchPage.module.css';

const DEBOUNCE_MS = 250;

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'results'; items: MenuSearchResult[] }
  | { status: 'error' };

function SearchIcon() {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${iconsUrl}#i-search`} />
    </svg>
  );
}

export default function MenuSearchPage() {
  const [text, setText] = useState('');
  // `attempt` changes on every explicit submit or retry so the same term can be searched again.
  const [request, setRequest] = useState({ term: '', attempt: 0 });
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const inputRef = useRef<HTMLInputElement>(null);
  const term = request.term;

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === term) return;
    if (!trimmed) {
      setRequest((r) => ({ term: '', attempt: r.attempt + 1 }));
      return;
    }
    const timer = setTimeout(
      () => setRequest((r) => ({ term: trimmed, attempt: r.attempt + 1 })),
      DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [text, term]);

  useEffect(() => {
    if (!request.term) {
      setState({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading' });
    searchMenu(request.term, controller.signal).then(
      (items) => setState({ status: 'results', items }),
      () => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      },
    );
    return () => controller.abort();
  }, [request]);

  function submitNow(event?: FormEvent) {
    event?.preventDefault();
    setRequest((r) => ({ term: text.trim(), attempt: r.attempt + 1 }));
  }

  function clear() {
    setText('');
    inputRef.current?.focus();
  }

  const showCount = state.status === 'results' && state.items.length > 0;

  return (
    <>
      <header className={styles.menuHeader}>
        <span className={styles.menuBrand}>Our menu</span>
        <button
          className="btn btn-ghost btn-icon"
          type="button"
          aria-label="Search"
          onClick={() => inputRef.current?.focus()}
        >
          <SearchIcon />
        </button>
      </header>
      <main className={styles.wrap}>
        <div className="page">
          <div className="page-header">
            <div className="page-title">
              <h1 className={styles.title}>Search the menu</h1>
            </div>
          </div>
          <div className="page-body">
            <form className={styles.searchForm} role="search" onSubmit={submitNow}>
              <div className="field">
                <label htmlFor="q">Search dishes</label>
                <div className={styles.searchBox}>
                  <span className={styles.searchIcon}>
                    <SearchIcon />
                  </span>
                  <input
                    ref={inputRef}
                    className="input"
                    id="q"
                    type="search"
                    name="q"
                    autoComplete="off"
                    aria-describedby="q-hint"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <button
                    className={`btn btn-ghost btn-icon ${styles.searchClear}`}
                    type="button"
                    aria-label="Clear search"
                    hidden={!text}
                    onClick={clear}
                  >
                    ×
                  </button>
                </div>
                <span className="field-hint" id="q-hint">
                  Matches dish names and descriptions. No sign-in needed.
                </span>
              </div>
              <button className="btn btn-primary" type="submit">
                Search
              </button>
            </form>

            <div className={styles.results} aria-busy={state.status === 'loading'}>
              {state.status === 'idle' && (
                <div className="empty-state">
                  <h2 className={styles.emptyHeading}>Find a dish quickly</h2>
                  <p className={styles.emptyText}>
                    Type a dish name or an ingredient, such as “caesar” or “mushroom”.
                  </p>
                </div>
              )}

              {state.status === 'loading' && (
                <>
                  <p className={styles.resultsHead} role="status">
                    Searching…
                  </p>
                  <ul className={styles.grid} aria-label="Loading results">
                    {[0, 1, 2].map((n) => (
                      <li key={n} className={`card ${styles.skelCard}`}>
                        <div className={`skeleton ${styles.skelPhoto}`} />
                        <div>
                          <div className={`skeleton ${styles.skelLine}`} />
                          <div className={`skeleton ${styles.skelLine}`} />
                          <div className={`skeleton ${styles.skelLine}`} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {state.status === 'results' && (
                <>
                  {showCount && (
                    <h2 className={styles.resultsHead} role="status">
                      {state.items.length === 1
                        ? `1 dish matches “${term}”`
                        : `${state.items.length} dishes match “${term}”`}
                    </h2>
                  )}
                  {showCount && (
                    <ul className={styles.grid} aria-label="Search results">
                      {state.items.map((item) => (
                        <DishCard key={item.id} dish={item} term={term} />
                      ))}
                    </ul>
                  )}
                  {!showCount && (
                    <div className="empty-state">
                      <h2 className={styles.emptyHeading}>No dishes match your search</h2>
                      <p className={styles.emptyText}>
                        We couldn't find “{term}” in any dish name or description. Check the
                        spelling or try a shorter word.
                      </p>
                      <button className="btn btn-secondary" type="button" onClick={clear}>
                        Clear search
                      </button>
                    </div>
                  )}
                </>
              )}

              {state.status === 'error' && (
                <div className="alert alert-danger" role="alert">
                  <div className="stack stack-sm">
                    <strong>We couldn't search the menu</strong>
                    <span>Something went wrong on our side. Check your connection and try again.</span>
                    <div>
                      <button className="btn btn-secondary" type="button" onClick={() => submitNow()}>
                        Try again
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
