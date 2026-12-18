import { formatMoney } from '../cart/cart';
import { useCart } from '../cart/CartProvider';
import Icon from './Icon';
import styles from './CartPill.module.css';

export default function CartPill({ onPress }: { onPress: () => void }) {
  const { count, totalCents } = useCart();
  const total = formatMoney(totalCents);
  return (
    <button
      type="button"
      className={styles.pill}
      aria-label={`Open cart: ${count} ${count === 1 ? 'item' : 'items'}, total ${total}`}
      onClick={onPress}
    >
      <Icon name="tag" />
      <span>Cart</span>
      <span className={styles.count}>{count}</span>
      <span className={styles.total}>{total}</span>
    </button>
  );
}
