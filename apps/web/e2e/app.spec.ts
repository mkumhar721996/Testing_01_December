import { test, expect } from '@playwright/test';

test('home page shows the New run screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'New run' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'New run' })).toHaveAttribute('aria-current', 'page');
});
