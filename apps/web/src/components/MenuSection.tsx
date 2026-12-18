import type { Category, MenuItem } from '../api/menu';
import MenuItemRow from './MenuItemRow';
import styles from './MenuSection.module.css';

type Props = {
  category: Category;
  onAdd: (item: MenuItem) => void;
  onSoldOutPress: (item: MenuItem) => void;
};

export function sectionId(categoryId: number): string {
  return `category-${categoryId}`;
}

export default function MenuSection({ category, onAdd, onSoldOutPress }: Props) {
  const headingId = `${sectionId(category.id)}-heading`;
  return (
    <section
      id={sectionId(category.id)}
      className={`${styles.section} stack stack-sm`}
      aria-labelledby={headingId}
    >
      <h2 id={headingId}>{category.name}</h2>
      <div className="card card-flush">
        {category.items.map((item) => (
          <MenuItemRow key={item.id} item={item} onAdd={onAdd} onSoldOutPress={onSoldOutPress} />
        ))}
      </div>
    </section>
  );
}
