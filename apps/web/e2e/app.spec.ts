import { test, expect } from '@playwright/test';

test('home page shows the menu heading', async ({ page }) => {
  await page.route('**/api/menu', (route) =>
    route.fulfill({ json: { currency: 'USD', categories: [] } }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Menu', level: 1 })).toBeVisible();
});
