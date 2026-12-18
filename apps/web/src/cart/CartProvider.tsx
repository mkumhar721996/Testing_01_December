import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { cartReducer, type CartState } from './cart';

const STORAGE_KEY = 'cart';
const EMPTY: CartState = { count: 0, totalCents: 0 };

type CartContextValue = CartState & { add: (unitPriceCents: number) => void };

const CartContext = createContext<CartContextValue | null>(null);

function loadCart(): CartState {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (Number.isInteger(stored?.count) && Number.isInteger(stored?.totalCents)) {
      return { count: stored.count, totalCents: stored.totalCents };
    }
  } catch {
    // Unreadable storage: start with an empty cart.
  }
  return EMPTY;
}

// Stopgap: the Cart & Checkout epic replaces this with a server cart behind the same hook.
export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, undefined, loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the cart still works for this visit.
    }
  }, [state]);

  const value = useMemo<CartContextValue>(
    () => ({ ...state, add: (unitPriceCents) => dispatch({ type: 'add', unitPriceCents }) }),
    [state],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
