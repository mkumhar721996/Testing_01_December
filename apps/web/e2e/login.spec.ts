import { test, expect } from '@playwright/test';

test('login page shows both sections styled by tokens', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to Acme' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.locator('input, textarea, select')).toHaveCount(0);

  const card = page.locator('section.card').first();
  const [actual, expected] = await page.evaluate((el) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--color-surface)';
    document.body.appendChild(probe);
    const resolved = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [getComputedStyle(el as Element).backgroundColor, resolved];
  }, await card.elementHandle());
  expect(actual).toBe(expected);
});
