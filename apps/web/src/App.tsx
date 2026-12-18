import { CartProvider } from './cart/CartProvider';
import MenuPage from './pages/MenuPage';

export default function App() {
  return (
    <CartProvider>
      <MenuPage />
    </CartProvider>
  );
}
