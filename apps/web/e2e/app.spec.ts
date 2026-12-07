import { test, expect } from '@playwright/test';

// Needs the API running against a migrated database with VITE_DEV_USER_ID set to a member of
// the first project (see apps/api/README.md).
test('report a defect, find it by a description word, open it and retitle it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Defects' })).toBeVisible();

  await page.getByRole('button', { name: 'Report defect' }).first().click();
  await page.getByLabel('Title').fill('Refund webhook is sent twice');
  await page.getByLabel('Description').fill('After a gateway timeout the webhook retries');
  await page.locator('#c-sev').selectOption('Major');
  await page.getByRole('dialog').getByRole('button', { name: 'Report defect' }).click();
  await expect(page.getByText(/reported\. Status New, owner unassigned\./)).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search defects' }).fill('timeout');
  await page.getByRole('link', { name: 'Refund webhook is sent twice' }).click();

  await page.getByLabel('Title').fill('Refund webhook is sent once');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Refund webhook is sent once' }),
  ).toBeVisible();
});
