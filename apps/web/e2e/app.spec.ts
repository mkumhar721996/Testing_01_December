import { test, expect } from '@playwright/test';

test('home page shows the heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'comp_web_app' })).toBeVisible();
});
