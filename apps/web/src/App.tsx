import { useEffect, useState } from 'react';
import styles from './App.module.css';
import { CartProvider } from './cart/CartContext';
import CartScreen from './cart/CartScreen';
import MenuScreen from './menu/MenuScreen';

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  const onCart = hash === '#/cart';
  return (
    <CartProvider>
      <header className={styles.topbar}>
        <strong className={styles.brand}>Food Ordering</strong>
        <nav className={styles.topnav} aria-label="Main">
          <a href="#/" aria-current={onCart ? undefined : 'page'}>
            Menu
          </a>
        </nav>
      </header>
      {onCart ? <CartScreen /> : <MenuScreen />}
    </CartProvider>
  );
}
