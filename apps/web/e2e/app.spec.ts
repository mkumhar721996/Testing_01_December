import { test, expect } from '@playwright/test';

test('home page shows the heading', async ({ page }) => {
  await page.route('**/api/school/overview', (route) =>
    route.fulfill({
      json: {
        today: '2026-12-24',
        term: null,
        has_data: false,
        tiles: {
          students_enrolled: { count: 0, joined_this_term: 0 },
          attendance_today: { percentage: null, present: 0, expected: 0 },
          classes_today: { count: 0, awaiting_attendance: 0 },
          fees_overdue: { count: 0, oldest_days: null },
        },
        classes: [],
        needs_attention: { count: 0, items: [] },
      },
    }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'School Manager' })).toBeVisible();
});
