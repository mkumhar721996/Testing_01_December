import { test, expect } from '@playwright/test';

test('root shows the sign-in page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in to Acme' })).toBeVisible();
});
