import { test, expect } from '@playwright/test';

const menu = {
  currency: 'USD',
  categories: [
    {
      id: 1,
      name: 'Starters',
      items: [
        {
          id: 1,
          name: 'Burrata with roasted tomatoes',
          description:
            'Creamy burrata, slow-roasted tomatoes, basil oil and grilled sourdough with a very long description that must wrap.',
          price_cents: 1150,
          photo_url:
            'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
          available: true,
        },
      ],
    },
    {
      id: 2,
      name: 'Mains',
      items: [
        {
          id: 2,
          name: 'Slow-braised beef ragù',
          description: 'Pappardelle',
          price_cents: 1750,
          photo_url: null,
          available: false,
        },
      ],
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/menu', (route) => route.fulfill({ json: menu }));
});

test('menu list is visible without signing in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Starters' })).toBeVisible();
  await expect(page.getByText(/sign in/i)).toHaveCount(0);
});

test('phone layout has no horizontal scroll and shows every field', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  const heading = page.getByRole('heading', { name: 'Burrata with roasted tomatoes' });
  await expect(heading).toBeVisible();
  const card = page.getByRole('listitem').filter({ has: heading });
  await expect(card.getByText('$11.50')).toBeVisible();
  await expect(card.getByText(/very long description/)).toBeVisible();
  await expect(card.getByRole('img', { name: 'Photo of Burrata with roasted tomatoes' })).toBeVisible();
  await expect(card.getByText('Available')).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
