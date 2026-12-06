import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('offline data review loads without overflow and passes axe', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The catalogue starts here.');
  await expect(page.getByRole('listitem')).toHaveCount(24);
  const dimensions = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
