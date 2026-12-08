import styles from './MenuPage.module.css';
import type { MenuCategory } from './types';

interface CategoryChipsProps {
  categories: MenuCategory[];
}

export default function CategoryChips({ categories }: CategoryChipsProps) {
  const jumpTo = (id: number) => {
    document.getElementById(`cat-${id}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav className={styles.chips} aria-label="Menu categories">
      {categories.map((category) => (
        <button key={category.id} type="button" className="chip" onClick={() => jumpTo(category.id)}>
          {category.name}
        </button>
      ))}
    </nav>
  );
}
