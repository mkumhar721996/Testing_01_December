import { test, expect } from '@playwright/test';

test('HR creates an employee record', async ({ page }) => {
  await page.route('**/api/employees/options', (r) =>
    r.fulfill({
      json: { departments: ['Engineering'], managers: [{ id: 1, name: 'Priya Shah' }] },
    }),
  );
  await page.route('**/api/employees', (r) =>
    r.fulfill({ status: 201, json: { id: 2, invitation_sent: true } }),
  );
  await page.goto('/#/employees/new');
  await page.getByLabel('Full name').fill('Daniel Kowalski');
  await page.getByLabel('Work email').fill('daniel@northwind.example');
  await page.getByLabel('Department').selectOption('Engineering');
  await page.getByLabel('Job title').fill('Engineer');
  await page.getByLabel('Manager').selectOption({ label: 'Priya Shah' });
  await page.getByLabel('Start date').fill('2026-01-12');
  await page.getByRole('button', { name: 'Create employee' }).click();
  await expect(page.getByText('Employee record created')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View record' })).toBeVisible();
});
