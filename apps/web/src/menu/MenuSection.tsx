import DishCard from './DishCard';
import styles from './MenuPage.module.css';
import type { MenuCategory } from './types';

interface MenuSectionProps {
  category: MenuCategory;
  currency: string;
}

export default function MenuSection({ category, currency }: MenuSectionProps) {
  return (
    <section
      id={`cat-${category.id}`}
      className={styles.section}
      aria-labelledby={`cat-heading-${category.id}`}
    >
      <h2 id={`cat-heading-${category.id}`} className={styles.sectionTitle}>
        {category.name}
      </h2>
      <ul className={styles.grid}>
        {category.items.map((item) => (
          <DishCard key={item.id} item={item} currency={currency} />
        ))}
      </ul>
    </section>
  );
}
