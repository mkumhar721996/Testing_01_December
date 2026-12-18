import type { Category } from '../api/menu';
import { sectionId } from './MenuSection';
import styles from './CategoryNav.module.css';

export default function CategoryNav({ categories }: { categories: Category[] }) {
  return (
    <nav className={styles.cats} aria-label="Menu categories">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`chip ${styles.chip}`}
          onClick={() =>
            document.getElementById(sectionId(c.id))?.scrollIntoView?.({
              behavior: 'smooth',
              block: 'start',
            })
          }
        >
          {c.name}
        </button>
      ))}
    </nav>
  );
}
