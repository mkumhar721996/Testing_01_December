import { test, expect } from '@playwright/test';

test('home page links to the profile screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2, name: 'Home' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Self-service' }).getByRole('link', { name: /My profile/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'My profile' })).toBeVisible();
});
