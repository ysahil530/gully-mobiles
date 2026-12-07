import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  { name: 'home', path: '/', heading: /phones, cameras and accessories/i },
  { name: 'category', path: '/shop?category=phones', heading: /Phones/ },
  { name: 'product', path: '/product/aarvya-roshni', heading: /Roshni/ },
  { name: 'search', path: '/search?q=nazar', heading: /All the good stuff/ },
  { name: 'missing route', path: '/not-a-page', heading: /couldn’t find this page/i },
];

test('first hero slide is visible immediately and does not shift layout', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { loadCls: number }).loadCls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) (window as unknown as { loadCls: number }).loadCls += shift.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Festival-ready phones' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Featured offers' }).getByRole('link', { name: 'Shop phones' })).toBeVisible();
  const image = page.locator('.hero-slide--featured picture img');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  const expected = page.viewportSize()!.width < 768 ? 'hero-mobile-' : 'hero-desktop-';
  expect(await image.evaluate((element: HTMLImageElement) => element.currentSrc)).toContain(expected);
  const images = await page.evaluate(() => performance.getEntriesByType('resource')
    .map((entry) => entry.name).filter((name) => name.includes('/images/hero-')));
  expect(images).toHaveLength(1);
  expect(images[0]).toContain(expected);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { loadCls: number }).loadCls)).toBeLessThan(0.05);
  for (const alt of ['A selection of smartphones', 'A camera and lens on a table', 'Earbuds, a power bank and charging accessories']) {
    const categoryImage = page.getByRole('img', { name: alt });
    await expect(categoryImage).toHaveAttribute('loading', 'lazy');
    await expect(categoryImage).toHaveAttribute('width', '480');
    await expect(categoryImage).toHaveAttribute('height', '358');
    await categoryImage.scrollIntoViewIfNeeded();
    await expect.poll(() => categoryImage.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  }
});

test('hero preload is limited to the home page and mobile art is selected below 768px', async ({ page }) => {
  await page.goto('/shop');
  expect(await page.evaluate(() => performance.getEntriesByType('resource')
    .filter((entry) => entry.name.includes('/images/hero-')).length)).toBe(0);
  await page.setViewportSize({ width: 767, height: 900 });
  await page.goto('/');
  await expect.poll(() => page.locator('.hero-slide--featured img').evaluate((element: HTMLImageElement) => element.currentSrc)).toContain('hero-mobile-');
});

test('all hero artwork loads, controls are centred and category images have equal dimensions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const slider = page.getByRole('region', { name: 'Featured offers' });
  for (const [number, category] of [[2, 'cameras'], [3, 'mobiles'], [4, 'accessories']] as const) {
    await slider.getByRole('button', { name: `Show slide ${number}` }).click();
    const slide = slider.getByRole('group', { name: `${number} of 4` });
    const image = slide.locator('picture img');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    expect(await image.evaluate((element: HTMLImageElement) => element.currentSrc)).toContain(`category-${category}`);
    await expect(slide.getByText('Illustrative category image')).toBeVisible();
    const viewport = await slider.locator('.hero-viewport').boundingBox();
    const copy = await slide.locator('.hero-slide-copy').boundingBox();
    expect(copy!.y).toBeGreaterThanOrEqual(viewport!.y);
    expect(copy!.y + copy!.height).toBeLessThanOrEqual(viewport!.y + viewport!.height + 1);
  }
  const box = await slider.boundingBox();
  const dots = await slider.locator('.hero-dots').boundingBox();
  expect(Math.abs((dots!.x + dots!.width / 2) - (box!.x + box!.width / 2))).toBeLessThan(2);
  const dimensions = await page.locator('.department img').evaluateAll((images) =>
    images.map((image) => ({ width: image.getBoundingClientRect().width, height: image.getBoundingClientRect().height })));
  for (const dimension of dimensions) {
    expect(Math.abs(dimension.width - dimensions[0]!.width)).toBeLessThan(1);
    expect(Math.abs(dimension.height - dimensions[0]!.height)).toBeLessThan(1);
  }
});

test('hero slides move left on forward navigation and wrap without exposing the outgoing slide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const slider = page.getByRole('region', { name: 'Featured offers' });
  await slider.getByRole('button', { name: 'Show slide 4' }).click();
  const outgoing = slider.locator('.hero-slide--featured');
  const incoming = slider.locator('.hero-slide[aria-label="4 of 4"]');
  await expect(outgoing).toHaveAttribute('aria-hidden', 'true');
  await expect(outgoing.locator('a')).toHaveAttribute('tabindex', '-1');
  await page.waitForTimeout(180);
  const viewport = await slider.locator('.hero-viewport').boundingBox();
  const outBox = await outgoing.boundingBox();
  const inBox = await incoming.boundingBox();
  expect(outBox!.x).toBeLessThan(viewport!.x);
  expect(inBox!.x).toBeGreaterThan(viewport!.x);
  await expect(outgoing).toBeHidden({ timeout: 1500 });
  await slider.getByRole('button', { name: 'Show slide 4' }).press('ArrowRight');
  await expect(outgoing).toHaveClass(/hero-slide--enter-forward/);
  await expect(incoming).toHaveClass(/hero-slide--exit-forward/);
  await expect(incoming).toBeHidden({ timeout: 1500 });
  await expect(slider.getByRole('link', { name: 'Shop phones' })).toBeVisible();
});

test('category images appear in rails and search results and the header search submits', async ({ page }) => {
  await page.goto('/');
  const rail = page.getByRole('region', { name: 'Mirrorless cameras' });
  await expect(rail.locator('.product-card img').first()).toHaveAttribute('src', /category-cameras/);
  await expect(rail.getByText('Illustrative category image').first()).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search gadgets' }).fill('camera');
  await page.getByRole('button', { name: 'Submit gadget search' }).click();
  await expect(page).toHaveURL(/search\?q=camera/);
  const results = page.locator('.listing-results');
  await expect(results.locator('.product-card img').first()).toBeVisible();
  await expect(results.getByText('Illustrative category image').first()).toBeVisible();
});

test('product rails do not introduce page overflow after scrolling into view', async ({ page }) => {
  await page.goto('/');
  for (const title of ['Camera phones under ₹25,000', 'Mirrorless cameras', 'Accessories under ₹3,000']) {
    await page.getByRole('region', { name: title }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), title).toBe(true);
  }
});

test('search pagination keeps query, resets filters and supports history', async ({ page }) => {
  await page.goto('/search?q=phone');
  await expect(page.getByText('Showing 1 to 8 of 14 results')).toBeVisible();
  await page.getByRole('button', { name: 'Page 2' }).click();
  await expect(page).toHaveURL(/q=phone&page=2/);
  await expect(page.getByText('Showing 9 to 14 of 14 results', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '14 good finds' })).toBeFocused();
  await page.reload();
  await expect(page.getByText('Showing 9 to 14 of 14 results', { exact: true })).toBeVisible();
  await page.getByLabel('Brand').selectOption('Aarvya');
  await expect(page).toHaveURL(/q=phone&brand=Aarvya/);
  expect(new URL(page.url()).searchParams.has('page')).toBe(false);
  await page.goBack();
  await expect(page.getByText('Showing 9 to 14 of 14 results', { exact: true })).toBeVisible();
});

test('footer policy links open and focus the relevant fictional policy', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: '7-day replacement requests' }).click();
  await expect(page).toHaveURL(/\/policies#replacement$/);
  await expect(page.locator('#replacement')).toBeFocused();
  await expect(page.locator('#replacement')).toContainText('Change-of-mind returns are not offered');
});

test('GullyMobiles rebrand preserves legacy cart and chat across reloads', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await page.addInitScript(() => {
    if (!localStorage.getItem('gullymobiles:cart:v1')) {
      localStorage.setItem('gadget-galli:cart:v1', JSON.stringify([{ id: 'ph-06', quantity: 2 }]));
    }
    if (!sessionStorage.getItem('gullymobiles:conversation-v1')) {
      sessionStorage.setItem('gadget-galli:conversation-v1', JSON.stringify({
        sessionId: 'b'.repeat(32), messages: [{ role: 'user', content: 'Saved camera question' }],
      }));
    }
  });
  await page.goto('/');
  await expect(page).toHaveTitle('Phones and cameras, curated | GullyMobiles');
  await expect(page.getByRole('link', { name: /GullyMobiles.*Home/ })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toContainText('Phones and cameras, curated');
  await expect(page.getByRole('contentinfo')).toContainText('fictional products');
  await page.getByRole('button', { name: 'Shopping bag, 2 items' }).click();
  await expect(page.getByRole('dialog').getByText('₹47,998')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => localStorage.getItem('gadget-galli:cart:v1'))).toBeNull();
  await page.getByRole('button', { name: 'Ask AI', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Ask GullyMobiles AI/i });
  await expect(dialog.getByText('Saved camera question')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('gadget-galli:conversation-v1'))).toBeNull();
  await dialog.getByRole('button', { name: 'Clear conversation' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Shopping bag, 2 items' })).toBeVisible();
  await page.getByRole('button', { name: 'Ask AI', exact: true }).click();
  await expect(page.getByText('Saved camera question')).toHaveCount(0);
});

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
  await page.getByRole('link', { name: /Phones for every day/i }).click();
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

test('keyboard search sends the exact query to the assistant', async ({ page }) => {
  let sent = '';
  await page.route('**/api/chat', async (route) => {
    sent = (route.request().postDataJSON() as { message: string }).message;
    const events = [
      ['status', { step: 'search_products' }],
      ['token', { text: 'Try another search.' }],
      ['blocks', { blocks: [{ type: 'text', content: 'Try another search.' }], citations: [], sources: [] }],
      ['usage', { usage: { total_tokens: 10 } }],
      ['done', { status: 'ok', limit: null, iterations: 1, tool_calls: [] }],
    ];
    await route.fulfill({ status: 200, contentType: 'text/event-stream',
      body: events.map(([name, value]) => `event: ${name}\ndata: ${JSON.stringify(value)}\n\n`).join('') });
  });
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
  const dialog = page.getByRole('dialog', { name: /ask gullymobiles ai/i });
  await expect(dialog.getByRole('button', { name: 'Close assistant' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  await expect(dialog.getByText('sasta imaginary rocket')).toBeVisible();
  await expect(dialog.getByText('Try another search.')).toBeVisible();
  expect(sent).toBe('sasta imaginary rocket');
  await page.keyboard.press('Escape');
  await expect(ask).toBeFocused();
});

test('assistant renders accessible comparison, EMI and demo delivery blocks', async ({ page }) => {
  await page.route('**/api/chat', async (route) => {
    const events = [
      ['status', { step: 'compare_products' }],
      ['blocks', { sources: [{ id: 'kn-04', title: 'Camera review', text: 'Fictional review.', product_id: 'ph-06' }],
        citations: ['kn-04'], blocks: [
          { type: 'text', content: 'A review is available [kn-04].' },
          { type: 'comparison_table', product_ids: ['ph-06', 'ph-09'] },
          { type: 'emi_calculator', product_id: 'ph-06', default_months: 6 },
          { type: 'delivery_card', product_id: 'ph-06', pincode: '110001',
            result: { status: 'available', days: 3, message: 'Estimated delivery in 3 days (demo estimate).' } },
        ] }],
      ['done', { status: 'ok', limit: null, iterations: 1, tool_calls: [] }],
    ];
    await route.fulfill({ status: 200, contentType: 'text/event-stream',
      body: events.map(([name, value]) => `event: ${name}\ndata: ${JSON.stringify(value)}\n\n`).join('') });
  });
  await page.goto('/product/aarvya-roshni');
  await page.getByRole('button', { name: 'Ask AI' }).last().click();
  const dialog = page.getByRole('dialog', { name: /ask gullymobiles ai/i });
  const table = dialog.getByRole('table', { name: 'Product comparison' });
  await expect(table.getByRole('rowheader', { name: 'price inr' })).toBeVisible();
  await expect(table.getByText('₹23,999')).toBeVisible();
  const slider = dialog.getByRole('slider', { name: /repayment period/i });
  await expect(slider).toHaveValue('6');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('7');
  await expect(dialog.getByText(/term is not listed as a no-cost offer/i)).toBeVisible();
  const pincode = dialog.getByLabel('Pincode');
  await pincode.fill('012345');
  await dialog.getByRole('button', { name: 'Check' }).click();
  await expect(pincode).toHaveAttribute('aria-invalid', 'true');
  await dialog.getByRole('button', { name: 'Open source 1' }).click();
  await expect(dialog.getByRole('region', { name: 'Source details' })).toContainText('Fictional review.');
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('pincode validation and demo serviceability use the approved policy', async ({ page }) => {
  await page.goto('/product/aarvya-roshni');
  const pincode = page.getByLabel('Check delivery');
  await pincode.fill('012345');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(pincode).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/valid 6-digit pincode/)).toBeVisible();
  await pincode.fill('110001');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Estimated delivery in 3 days.')).toBeVisible();
  await pincode.fill('900001');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText(/Delivery is not available/)).toBeVisible();
});

test('keyboard-only assistant walkthrough and generated blocks reflow at 320px and zoom-equivalent width', async ({ page }) => {
  await page.route('**/api/chat', async (route) => {
    const blocks = [
      { type: 'text', content: 'A review is available [kn-04].' },
      { type: 'comparison_table', product_ids: ['ph-06', 'ph-09', 'ph-05'] },
      { type: 'emi_calculator', product_id: 'ph-06', default_months: 6 },
    ];
    const events = [
      ['blocks', { blocks, citations: ['kn-04'], sources: [
        { id: 'kn-04', title: 'Camera review', text: 'Fictional review.', product_id: 'ph-06' },
      ] }],
      ['done', { status: 'ok', limit: null, iterations: 1, tool_calls: [] }],
    ];
    await route.fulfill({ status: 200, contentType: 'text/event-stream',
      body: events.map(([name, value]) => `event: ${name}\ndata: ${JSON.stringify(value)}\n\n`).join('') });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/product/aarvya-roshni');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const opener = page.getByRole('button', { name: 'Ask AI' }).first();
  // Find controls using real Tab events rather than programmatic focus/click.
  for (let count = 0; count < 40 && !await opener.evaluate((el) => el === document.activeElement); count++) {
    await page.keyboard.press('Tab');
  }
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /ask gullymobiles ai/i });
  await expect(dialog.getByRole('button', { name: 'Close assistant' })).toBeFocused();
  const question = dialog.getByRole('textbox', { name: 'Ask a question' });
  await page.keyboard.press('Tab');
  await expect(question).toBeFocused();
  await page.keyboard.type('Compare Roshni and Nazar');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Send' })).toBeFocused();
  await page.keyboard.press('Enter');
  const slider = dialog.getByRole('slider', { name: /repayment period/i });
  await expect(slider).toBeVisible();
  const source = dialog.getByRole('button', { name: 'Open source 1' });
  for (let count = 0; count < 20 && !await source.evaluate((el) => el === document.activeElement); count++) {
    await page.keyboard.press('Tab');
  }
  await expect(source).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('region', { name: 'Source details' })).toContainText('Fictional review.');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('region', { name: 'Scrollable product comparison' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await expect(slider).toBeFocused();
  await page.keyboard.press('End');
  await expect(slider).toHaveValue('60');
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('1');
  for (const width of [320, 640]) {
    await page.setViewportSize({ width, height: width === 320 ? 900 : 450 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  }
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('reduced motion disables hero autoplay and cart flight animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Autoplay disabled for reduced motion' })).toBeDisabled();
  await page.waitForTimeout(6200);
  await expect(page.getByRole('heading', { name: 'Festival-ready phones' })).toBeVisible();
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
        // Compact mouse-operated hero dots are 32px; coarse/touch dots remain
        // 44px and are checked in a touch-enabled browser context below.
        const minimumWidth = el.closest('.hero-dots') && !el.classList.contains('hero-pause')
          && !matchMedia('(pointer:coarse)').matches ? 32 : 44;
        return Math.round(rect.width * 100) / 100 < minimumWidth || Math.round(rect.height * 100) / 100 < 44
          ? [{ text: el.textContent?.trim(), width: rect.width, height: rect.height, outer: el.outerHTML.slice(0, 200) }]
          : [];
      }));
    expect(tooSmall, route.path).toEqual([]);
  }
});

test('product and assistant images load, colour tags are removed and selecting a product closes the assistant', async ({ page }) => {
  await page.route('**/api/chat', (route) => route.fulfill({ status: 200, contentType: 'text/event-stream',
    body: `event: blocks\ndata: ${JSON.stringify({ blocks: [{ type: 'product_carousel', product_ids: ['cam-01'] }], sources: [] })}\n\n`
      + 'event: done\ndata: {"status":"ok","limit":null}\n\n' }));
  await page.goto('/product/aarvya-roshni');
  const image = page.locator('.gallery-main img');
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await expect(page.getByText('Available colours')).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText(/fictional|\bdemo\b/i);
  await page.getByRole('button', { name: 'Ask AI' }).first().click();
  const dialog = page.getByRole('dialog', { name: /Ask GullyMobiles AI/ });
  await dialog.getByRole('textbox', { name: 'Ask a question' }).fill('Show a camera');
  await dialog.getByRole('button', { name: 'Send' }).click();
  const suggestedImage = dialog.locator('.assistant-product img');
  await expect.poll(() => suggestedImage.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await suggestedImage.click();
  await expect(page).toHaveURL(/\/product\/drishyaq-nayan-m1$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Nayan M1');
  await expect(page.locator('#app-shell')).not.toHaveAttribute('inert', '');
});

test('recent searches align with the input and route navigation clears stale search text', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search gadgets' }).fill('camera');
  await page.getByRole('button', { name: 'Submit gadget search' }).click();
  await expect(page.getByRole('searchbox', { name: 'Search gadgets' })).toHaveValue('camera');
  await page.getByRole('link', { name: /GullyMobiles.*Home/ }).click();
  const search = page.getByRole('searchbox', { name: 'Search gadgets' });
  await expect(search).toHaveValue('');
  await search.click();
  const recent = page.getByRole('region', { name: 'Recent searches' });
  await expect(recent).toBeVisible();
  const form = await page.locator('.header-search').boundingBox();
  const panel = await recent.boundingBox();
  expect(Math.abs(panel!.x - form!.x)).toBeLessThan(1);
  expect(Math.abs(panel!.width - form!.width)).toBeLessThan(1);
  expect(panel!.y).toBeGreaterThanOrEqual(form!.y + form!.height);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await search.press('Escape');
  await expect(recent).toHaveCount(0);
});

test('hero controls are compact, icon-only and retain 44px touch targets', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 900 }, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/');
    const controls = page.locator('.hero-controls');
    await expect(controls.getByRole('button', { name: 'Previous slide' })).toHaveCount(0);
    await expect(controls.getByRole('button', { name: 'Next slide' })).toHaveCount(0);
    await expect(controls.locator('.hero-pause svg')).toBeVisible();
    await expect(controls.locator('.hero-pause')).toHaveText('');
    for (const button of await controls.getByRole('button').all()) {
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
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
  await page.getByRole('link', { name: /GullyMobiles.*Home/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Phones, cameras and accessories');
  expect(await page.evaluate(() => (window as unknown as { transitionCalls: number }).transitionCalls)).toBe(1);
  await page.evaluate(() => { Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true }); });
  await page.getByRole('link', { name: 'Explore the collection' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('All the good stuff');
});
