import styles from '../menu/MenuScreen.module.css';
import { useCart } from './CartContext';
import { formatMoney } from './cartReducer';

export const CART_HASH = '#/cart';

export default function CartSummaryLink() {
  const { count, totalCents } = useCart();
  const total = formatMoney(totalCents);
  return (
    <button
      type="button"
      className="btn btn-primary btn-lg"
      aria-label={`Go to cart: ${count} ${count === 1 ? 'item' : 'items'}, ${total}`}
      onClick={() => {
        window.location.hash = CART_HASH;
      }}
    >
      <span>Cart ({count})</span>&nbsp;<span className={styles['cart-total']}>{total}</span>
    </button>
  );
}
