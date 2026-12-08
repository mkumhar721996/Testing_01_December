import { test, expect } from '@playwright/test';

const item = {
  id: 1,
  name: 'Margherita pizza',
  category: 'Pizza',
  description: 'San Marzano tomato, fresh mozzarella and basil.',
  photo_url: null,
  base_price_cents: 1300,
  currency: 'USD',
  available: true,
  sizes: [
    { id: 1, name: 'Small', price_cents: 1100 },
    { id: 3, name: 'Large', price_cents: 1600 },
  ],
  addons: [{ id: 1, name: 'Extra mozzarella', price_cents: 200 }],
  removals: [{ id: 1, name: 'No basil' }],
};

test('item detail updates the price from the chosen options', async ({ page }) => {
  await page.route('**/menu/items/1', (route) => route.fulfill({ json: item }));
  await page.goto('/items/1');

  const price = page.getByRole('status', { name: /price/i });
  await expect(price).toContainText('$13.00');
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);

  await page.getByRole('radio', { name: /Large/ }).check();
  await expect(price).toContainText('$16.00');

  await page.getByRole('checkbox', { name: /No basil/ }).check();
  await expect(price).toContainText('$16.00');
});
