import type { MenuItem } from '../api/menu';
import { formatMoney } from '../cart/cart';
import styles from './MenuItemRow.module.css';

type Props = {
  item: MenuItem;
  /** Adds the item, or opens its options when it has any. */
  onAdd: (item: MenuItem) => void;
  onSoldOutPress: (item: MenuItem) => void;
};

export default function MenuItemRow({ item, onAdd, onSoldOutPress }: Props) {
  const hasOptions = item.option_groups.length > 0;
  const label = item.sold_out || !hasOptions ? 'Add' : 'Choose options';
  const press = () => (item.sold_out ? onSoldOutPress(item) : onAdd(item));
  const variant = hasOptions || item.sold_out ? 'btn-secondary' : 'btn-primary';

  return (
    <div className={`${styles.row} ${item.sold_out ? styles.soldOut : ''}`}>
      <div className={styles.text}>
        <span className={styles.name}>{item.name}</span>
        <span className={styles.desc}>{item.description}</span>
      </div>
      <div className={styles.side}>
        {item.sold_out && <span className="badge badge-danger">Sold out</span>}
        <span className={styles.price}>
          {hasOptions && !item.sold_out && <span className={styles.from}>from</span>}
          {hasOptions && !item.sold_out && ' '}
          {formatMoney(item.price_cents)}
        </span>
        <button
          type="button"
          className={`btn ${variant} ${styles.action}`}
          aria-label={`${label} ${item.name}${item.sold_out ? ' (sold out)' : ''}`}
          aria-disabled={item.sold_out ? 'true' : undefined}
          onClick={press}
        >
          {label}
        </button>
      </div>
    </div>
  );
}
