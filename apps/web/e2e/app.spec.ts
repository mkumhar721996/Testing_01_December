import { test, expect } from '@playwright/test';

test('adding an item updates the cart summary and opens Cart & Checkout', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add Tiramisu, $6.00' }).click();
  const cart = page.getByRole('button', { name: /^Go to cart/ });
  await expect(cart).toContainText('Cart (1)');
  await expect(cart).toContainText('$6.00');
  await cart.click();
  await expect(page).toHaveURL(/#\/cart$/);
  await expect(page.getByRole('heading', { name: 'Cart & Checkout' })).toBeVisible();
});
