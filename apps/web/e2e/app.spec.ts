import { test, expect } from '@playwright/test';

test('home page shows the live runs', async ({ page }) => {
  await page.route('**/api/runs', (route) =>
    route.fulfill({ json: { in_progress: [], recently_ended: [] } }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Live runs' })).toBeVisible();
});
