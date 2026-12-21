import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    window.location.hash = '#/';
  });

  it('opens Cart & Checkout from the cart summary link and keeps the cart (AC4)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Add Tiramisu, $6.00' }));
    await user.click(screen.getByRole('button', { name: /^Go to cart/ }));
    expect(await screen.findByRole('heading', { name: 'Cart & Checkout', level: 1 })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Back to the menu' }));
    expect(await screen.findByRole('button', { name: /^Go to cart/ })).toHaveTextContent('Cart (1)');
  });
});
