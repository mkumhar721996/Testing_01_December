import styles from '../menu/MenuScreen.module.css';

// Placeholder: the Cart & Checkout story replaces this body.
export default function CartScreen() {
  return (
    <main className={styles['page-wrap']}>
      <h1 className="page-title">Cart & Checkout</h1>
      <a className="page-link" href="#/">
        Back to the menu
      </a>
    </main>
  );
}
