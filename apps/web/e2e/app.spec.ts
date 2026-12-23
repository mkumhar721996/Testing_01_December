import { test, expect } from '@playwright/test';

test('a signed-out visit shows the Sign in screen', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
