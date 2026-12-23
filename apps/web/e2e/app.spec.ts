import { test, expect } from '@playwright/test';

test('dashboard shows the heading', async ({ page }) => {
  await page.route('**/api/market-data', (route) =>
    route.fulfill({ json: { as_of: '2026-12-23T21:00:00Z', indices: [], watchlist: [] } }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2, name: 'Market dashboard' })).toBeVisible();
});
