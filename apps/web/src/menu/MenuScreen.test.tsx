import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider } from '../cart/CartContext';
import MenuScreen from './MenuScreen';
import { MENU_ITEMS } from './menuItems';

function setup() {
  render(
    <CartProvider>
      <MenuScreen />
    </CartProvider>,
  );
  return userEvent.setup();
}

describe('MenuScreen', () => {
  it('cart count rises when Add is pressed, staying on the Menu (AC1)', async () => {
    const user = setup();
    expect(screen.getByRole('button', { name: /^Go to cart: 0 items/ })).toHaveTextContent('Cart (0)');
    await user.click(screen.getByRole('button', { name: 'Add Tiramisu, $6.00' }));
    expect(screen.getByRole('button', { name: /^Go to cart/ })).toHaveTextContent('Cart (1)');
    expect(screen.getByRole('heading', { name: 'Menu', level: 1 })).toBeInTheDocument();
  });

  it('cart total is T+P after each Add (AC2)', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Add Pepperoni Pizza, $13.50' }));
    expect(screen.getByText('$13.50', { selector: '.cart-total' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Sparkling Water, $2.50' }));
    expect(screen.getByText('$16.00', { selector: '.cart-total' })).toBeInTheDocument();
  });

  it('clearing the search shows the full menu (AC3)', async () => {
    const user = setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search the menu' }), 'pizza{enter}');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getAllByRole('article')).toHaveLength(MENU_ITEMS.length);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('adds to an empty cart (AC5)', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Add Caesar Salad, $8.50' }));
    expect(screen.getByText('1 in cart')).toBeInTheDocument();
  });

  it('shows the no-match message (AC6)', async () => {
    const user = setup();
    await user.type(screen.getByRole('searchbox'), 'sushi{enter}');
    expect(screen.getByRole('heading', { name: 'No items match your search' })).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('offers Clear search in the empty state and it restores the menu (AC7)', async () => {
    const user = setup();
    await user.type(screen.getByRole('searchbox'), 'sushi{enter}');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getAllByRole('article')).toHaveLength(MENU_ITEMS.length);
  });
});
