import type { RefObject } from 'react';
import icons from '../../design/icons.svg?url';
import type { CategoryFilter, MenuCategory } from './menuApi';
import styles from './MenuSearch.module.css';

type Props = {
  term: string;
  onTermChange(term: string): void;
  onClear(): void;
  categories: MenuCategory[];
  category: CategoryFilter;
  onCategoryChange(category: CategoryFilter): void;
  inputRef: RefObject<HTMLInputElement | null>;
};

export default function MenuSearch({
  term,
  onTermChange,
  onClear,
  categories,
  category,
  onCategoryChange,
  inputRef,
}: Props) {
  const filters: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    ...categories.map((c) => ({ id: c.id, label: c.name })),
  ];
  return (
    <>
      <div className={styles.searchRow}>
        <div className="field">
          <label htmlFor="menu-search">Search the menu</label>
          <div className={styles.searchBox}>
            <svg className="icon" aria-hidden="true">
              <use href={`${icons}#i-search`} />
            </svg>
            <input
              ref={inputRef}
              id="menu-search"
              className="input"
              type="search"
              autoComplete="off"
              placeholder="Try pizza, basil or lemon"
              value={term}
              onChange={(e) => onTermChange(e.target.value)}
            />
          </div>
        </div>
        {term && (
          <button type="button" className="btn btn-secondary" onClick={onClear}>
            Clear search
          </button>
        )}
      </div>
      <div className={styles.catFilter} role="group" aria-label="Category">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`btn btn-secondary ${styles.catBtn}`}
            aria-pressed={category === f.id}
            onClick={() => onCategoryChange(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
    </>
  );
}
