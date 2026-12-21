import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { MenuItem } from '../menu/menuItems';
import { cartCount, cartReducer, cartTotalCents, emptyCart, type CartState } from './cartReducer';

type CartValue = {
  cart: CartState;
  count: number;
  totalCents: number;
  addItem: (item: MenuItem) => void;
  quantityOf: (itemId: string) => number;
};

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, emptyCart);
  const value = useMemo<CartValue>(
    () => ({
      cart,
      count: cartCount(cart),
      totalCents: cartTotalCents(cart),
      addItem: (item) => dispatch({ type: 'add', item }),
      quantityOf: (itemId) => cart.lines.find((l) => l.itemId === itemId)?.quantity ?? 0,
    }),
    [cart],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}
