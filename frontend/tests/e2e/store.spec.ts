import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  { name: 'home', path: '/', heading: /a little more wow/i },
  { name: 'category', path: '/shop?category=phones', heading: /Phones/ },
  { name: 'product', path: '/product/aarvya-roshni', heading: /Roshni/ },
  { name: 'search', path: '/search?q=nazar', heading: /All the good stuff/ },
  { name: 'missing route', path: '/not-a-page', heading: /nothing here/i },
];

for (const route of routes) {
  test(`${route.name} is responsive, offline and passes axe`, async ({ page }) => {
    const apiRequests: string[] = [];
    page.on('request', (request) => { if (request.url().includes('/api/')) apiRequests.push(request.url()); });
    await page.route('**/api/**', (blocked) => blocked.abort());
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(apiRequests).toEqual([]);
  });
}

test('browse, filter, add to bag, update quantity and restore after reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Phones Your everyday/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Phones');
  await page.getByLabel('Brand').selectOption('Aarvya');
  await page.getByLabel('Maximum price in rupees').fill('25000');
  await expect(page.getByRole('heading', { name: '3 good finds' })).toBeVisible();
  await page.getByRole('button', { name: 'Add Aarvya Roshni to bag' }).click();
  await expect(page.getByRole('status')).toContainText('quantity 1');
  const cart = page.getByRole('button', { name: 'Shopping bag, 1 item' });
  await cart.click();
  const dialog = page.getByRole('dialog', { name: /your bag/i });
  await expect(dialog.getByRole('button', { name: 'Close shopping bag' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Continue exploring' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close shopping bag' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Increase Roshni quantity' }).click();
  await expect(dialog.getByText('₹47,998')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Shopping bag, 2 items' })).toBeFocused();
  await page.reload();
  await page.getByRole('button', { name: 'Shopping bag, 2 items' }).click();
  await expect(page.getByRole('dialog').getByText('₹47,998')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Aarvya Roshni from bag' }).click();
  await expect(page.getByText('Your bag is feeling light.')).toBeVisible();
});

test('keyboard search keeps the exact query for the future AI handoff', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const search = page.getByRole('searchbox', { name: 'Search gadgets' });
  await search.focus();
  await search.fill('sasta imaginary rocket');
  await search.press('Enter');
  await expect(page).toHaveURL(/search\?q=sasta%20imaginary%20rocket/);
  const results = page.getByRole('region', { name: '0 good finds' });
  const ask = results.getByRole('button', { name: 'Ask AI' });
  await ask.click();
  const dialog = page.getByRole('dialog', { name: /a little help/i });
  await expect(dialog.getByRole('button', { name: 'Close AI preview' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  await expect(dialog.getByText('sasta imaginary rocket')).toBeVisible();
  await expect(dialog.getByText(/No message has been sent/)).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('gadget-galli:assistant-draft'))).toBe('sasta imaginary rocket');
  await page.keyboard.press('Escape');
  await expect(ask).toBeFocused();
});

test('pincode validation and demo serviceability use the approved policy', async ({ page }) => {
  await page.goto('/product/aarvya-roshni');
  const pincode = page.getByLabel('Check demo delivery');
  await pincode.fill('012345');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(pincode).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/valid 6-digit pincode/)).toBeVisible();
  await pincode.fill('110001');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Estimated delivery in 3 days (demo estimate).')).toBeVisible();
  await pincode.fill('900001');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText(/Delivery is not available/)).toBeVisible();
});

test('reduced motion removes the hero and cart flight animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const duration = await page.locator('.hero-device').evaluate((element) => getComputedStyle(element).animationDuration);
  expect(parseFloat(duration)).toBeLessThanOrEqual(0.00001);
  await page.getByRole('button', { name: 'Add Aarvya Roshni to bag' }).click();
  await expect(page.locator('.flying-dot')).toHaveCount(0);
});

test('320px reflow and 200% zoom-equivalent viewport have no page-level overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), route.path).toBe(true);
  }
  // Real browser zoom halves the CSS viewport and changes media queries.
  // CSS body zoom does NOT, so use the 1280/2 layout equivalent instead.
  // This still does not substitute for a manual real-browser zoom walkthrough.
  await page.setViewportSize({ width: 640, height: 450 });
  for (const route of routes.slice(0, 4)) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), route.path).toBe(true);
  }
});

test('visible touch controls are at least 44 by 44 pixels', async ({ page }) => {
  for (const route of routes.slice(0, 4)) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const tooSmall = await page.locator('a[href], button:not(:disabled), input, select').evaluateAll((elements) =>
      elements.flatMap((element) => {
        const el = element as HTMLElement;
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (style.display === 'none' || style.visibility === 'hidden' || !rect.width || !rect.height
          || el.getAttribute('aria-hidden') === 'true' || el.classList.contains('skip-link')) return [];
        // Layout/transform arithmetic can produce 43.99994 for a 44px target.
        return Math.round(rect.width * 100) / 100 < 44 || Math.round(rect.height * 100) / 100 < 44
          ? [{ text: el.textContent?.trim(), width: rect.width, height: rect.height, outer: el.outerHTML.slice(0, 200) }]
          : [];
      }));
    expect(tooSmall, route.path).toEqual([]);
  }
});

test('view transitions enhance navigation without breaking unsupported or reduced-motion browsers', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const original = document.startViewTransition.bind(document);
    Object.assign(window, { transitionCalls: 0 });
    document.startViewTransition = (...args) => {
      (window as unknown as { transitionCalls: number }).transitionCalls++;
      return original(...args);
    };
  });
  await page.getByRole('link', { name: 'Explore the collection' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('All the good stuff');
  expect(await page.evaluate(() => (window as unknown as { transitionCalls: number }).transitionCalls)).toBe(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: /gadgetgalli.*Home/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A little more wow.');
  expect(await page.evaluate(() => (window as unknown as { transitionCalls: number }).transitionCalls)).toBe(1);
  await page.evaluate(() => { Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true }); });
  await page.getByRole('link', { name: 'Explore the collection' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('All the good stuff');
});
