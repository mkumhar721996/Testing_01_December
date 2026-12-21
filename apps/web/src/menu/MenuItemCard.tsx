import { formatMoney } from '../cart/cartReducer';
import styles from './MenuScreen.module.css';
import type { MenuItem } from './menuItems';

type Props = { item: MenuItem; quantity: number; onAdd: (item: MenuItem) => void };

export default function MenuItemCard({ item, quantity, onAdd }: Props) {
  const price = formatMoney(item.priceCents);
  return (
    <article className={`card ${styles['menu-item']}`}>
      <div className={styles.ph} aria-hidden="true" />
      <h2>{item.name}</h2>
      <p>{item.description}</p>
      <div className={styles.buy}>
        <span className={styles.price}>{price}</span>
        <span className={styles['buy-actions']}>
          {quantity > 0 && <span className="badge badge-primary">{quantity} in cart</span>}
          <button type="button" className="btn" aria-label={`Add ${item.name}, ${price}`} onClick={() => onAdd(item)}>
            Add
          </button>
        </span>
      </div>
    </article>
  );
}
