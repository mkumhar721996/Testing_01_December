import { test, expect } from '@playwright/test';

test('home page asks a signed-out visitor to sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in to see test runs' })).toBeVisible();
});
