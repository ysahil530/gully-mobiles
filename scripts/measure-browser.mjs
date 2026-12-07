// Production-only browser evidence: sampled Event Timing, actual loaded JS, contrast.
// This is lab interaction evidence, not a field/CrUX INP or WCAG conformance claim.
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'frontend/package.json'));
const { chromium } = require('playwright');
const reports = resolve(root, 'docs/reports');
const phase = process.argv.find((arg) => arg.startsWith('--phase='))?.split('=')[1] ?? '2';
if (!/^(2|6|7)(-baseline)?$/.test(phase)) throw new Error('Choose phase 2, 6, or 7, optionally with -baseline.');
const smokeOption = process.argv.find((arg) => arg.startsWith('--smoke-width='));
const smoke = process.argv.includes('--smoke') || Boolean(smokeOption);
const smokeWidth = Number(smokeOption?.split('=')[1] ?? 360);
if (![360, 768, 1280].includes(smokeWidth)) throw new Error('Choose smoke width 360, 768 or 1280.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const buildHash = createHash('sha256').update(await readFile(resolve(root, 'frontend/dist/index.html'))).digest('hex');
const routes = [
  ['home', '/'], ['phones', '/shop?category=phones'],
  ['product', '/product/aarvya-roshni'], ['search', '/search?q=nazar'],
];
const browser = await chromium.launch();
const results = [];
let bundle;
try {
  for (const width of smoke ? [smokeWidth] : [360, 768, 1280]) {
    for (const [route, path] of smoke ? routes.slice(0, 1) : routes) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 1_600_000 / 8,
        uploadThroughput: 750_000 / 8, connectionType: 'cellular3g',
      });
      const loadedJS = new Set();
      page.on('response', (response) => {
        if (new URL(response.url()).pathname.endsWith('.js')) loadedJS.add(new URL(response.url()).pathname);
      });
      await page.route('**/api/**', (request) => request.abort());
      await page.addInitScript(() => {
        window.__eventEvidence = { supported: PerformanceObserver.supportedEntryTypes.includes('event'), entries: [], trustedInputs: 0 };
        const record = (list) => {
          for (const event of list.getEntries()) {
            if (event.interactionId) window.__eventEvidence.entries.push({
              name: event.name, interactionId: event.interactionId, startTime: event.startTime,
              duration: event.duration, processingStart: event.processingStart, processingEnd: event.processingEnd,
            });
          }
        };
        if (window.__eventEvidence.supported) {
          new PerformanceObserver(record).observe({ type: 'event', buffered: true, durationThreshold: 16 });
          new PerformanceObserver(record).observe({ type: 'first-input', buffered: true });
        }
        for (const type of ['click', 'keydown']) document.addEventListener(type, (event) => {
          if (event.isTrusted) window.__eventEvidence.trustedInputs += 1;
        }, true);
      });
      await page.goto(`http://127.0.0.1:4173${path}`);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      if (width === 360 || width === 1280) {
        await page.screenshot({ path: resolve(root, `.tmp/${route}-final-${width}.png`), fullPage: true });
      }
      if (route === 'home' && (width === 360 || smoke)) {
        const assets = [];
        for (const path of [...loadedJS].sort()) {
          const contents = await readFile(resolve(root, `frontend/dist${path}`));
          assets.push({ path, bytes: contents.length, gzip_bytes: gzipSync(contents).length });
        }
        bundle = { route: '/', build_hash: buildHash, method: 'Actual home script responses before any interaction; gzip level 6',
          assets, initial_gzip_bytes: assets.reduce((sum, asset) => sum + asset.gzip_bytes, 0) };
        bundle.budget_bytes = 120_000;
        bundle.pass = bundle.initial_gzip_bytes < bundle.budget_bytes;
      }
      // Let each input's next frame paint before starting another expensive
      // Playwright locator query. The browser's duration is still observed;
      // the pause does not subtract event-handler or paint time.
      if (route === 'home') {
        await page.getByRole('button', { name: 'Add Aarvya Roshni to bag' }).click();
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Shopping bag, 1 item' }).click();
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Increase Roshni quantity' }).click();
        await page.waitForTimeout(150);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        await page.getByRole('searchbox', { name: 'Search gadgets' }).pressSequentially('sasta phone', { delay: 50 });
        await page.waitForTimeout(150);
      } else if (route === 'phones') {
        await page.getByLabel('Brand', { exact: true }).selectOption('Aarvya');
        await page.waitForTimeout(150);
        await page.getByLabel('Maximum price in rupees').pressSequentially('25000', { delay: 50 });
        await page.waitForTimeout(150);
        await page.getByLabel('Sort by').selectOption('price-asc');
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Add Aarvya Roshni to bag' }).click();
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Shopping bag, 1 item' }).click();
        await page.waitForTimeout(150);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
      } else if (route === 'product') {
        await page.getByLabel('Check demo delivery').pressSequentially('110001', { delay: 50 });
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Check', exact: true }).click();
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Add to bag', exact: true }).click();
        await page.waitForTimeout(150);
        await page.locator('.product-info').getByRole('button', { name: 'Ask AI' }).click();
        await page.waitForTimeout(150);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
      } else {
        const query = page.getByRole('searchbox', { name: 'Search products' });
        await query.fill('');
        await page.waitForTimeout(150);
        await query.pressSequentially('camera wala phone', { delay: 50 });
        await page.waitForTimeout(250);
        await page.getByRole('heading', { name: '14 good finds' }).waitFor();
        await page.waitForTimeout(150);
        await page.getByLabel('Sort by').selectOption('rating');
        await page.waitForTimeout(150);
        await page.getByRole('button', { name: 'Clear all', exact: true }).click();
        await page.waitForTimeout(250);
        await page.getByRole('heading', { name: '24 good finds' }).waitFor();
      }
      await page.waitForTimeout(500);
      const evidence = await page.evaluate(() => window.__eventEvidence);
      const groups = new Map();
      for (const entry of evidence.entries) groups.set(entry.interactionId,
        Math.max(groups.get(entry.interactionId) ?? 0, entry.duration));
      const maximum = groups.size ? Math.max(...groups.values()) : null;
      // Event Timing omits later interactions below 16ms. Retain that lower
      // observation floor plus a full 8ms quantization margin as a conservative
      // upper bound, never invent a zero or ignore rounding of Event Timing.
      const upperBound = maximum === null ? null : Math.max(16, maximum + 8);
      const row = { route, path, width, ...evidence, observed_interaction_ids: groups.size,
        worst_observed_duration_ms: maximum, sampled_inp_upper_bound_ms: upperBound,
        pass: evidence.supported && evidence.trustedInputs >= 5 && upperBound !== null && upperBound < 200 };
      results.push(row);
      console.log(JSON.stringify({ route, width, trusted_inputs: evidence.trustedInputs, upper_bound_ms: upperBound, pass: row.pass }));
      await context.close();
    }
  }
} finally {
  await browser.close();
}

// Compute the relevant opaque hero text/background pairs for each design.
function luminance(hex) {
  const channels = hex.match(/[a-f\d]{2}/gi).map((pair) => parseInt(pair, 16) / 255)
    .map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}
const contrast = [];
if (phase === '7') {
  for (const [foreground, background] of [
    ['#1c1b19', '#ffffff'], ['#5a5651', '#ffffff'], ['#006b55', '#ffffff'],
    ['#ffffff', '#006b55'], ['#005543', '#e8eee8'],
  ]) {
    const light = Math.max(luminance(foreground), luminance(background));
    const dark = Math.min(luminance(foreground), luminance(background));
    const ratio = (light + .05) / (dark + .05);
    contrast.push({ foreground, background, ratio, pass: ratio >= 4.5 });
  }
} else {
  for (const foreground of ['#ffffff', '#f3f1ff', '#e2f88c', '#d9f782', '#eeeaf8', '#e6def4', '#e5ddf6', '#e7e0f6']) {
    for (const background of ['#55408d', '#38265e', '#211735', '#24183e', '#342452']) {
      const light = Math.max(luminance(foreground), luminance(background));
      const dark = Math.min(luminance(foreground), luminance(background));
      const ratio = (light + .05) / (dark + .05);
      contrast.push({ foreground, background, ratio, pass: ratio >= 4.5 });
    }
  }
  for (const [foreground, background] of [['#1b1b24', '#f4f6c5'], ['#25233a', '#e2f88c']]) {
    const ratio = (luminance(background) + .05) / (luminance(foreground) + .05);
    contrast.push({ foreground, background, ratio, pass: ratio >= 4.5 });
  }
}
await mkdir(reports, { recursive: true });
const output = { measured_at: new Date().toISOString(), build_hash: buildHash,
  browser: browser.version(), method: 'Scripted real trusted input; Chromium Event Timing; 4x CPU; 1.6Mbps/150ms network; backend requests blocked',
  limitations: 'Not field/CrUX INP. Fewer than 50 scripted interactions per route. Upper bound = max(16, worst measured duration + 8ms quantization margin). Event Timing omits later events below 16ms; first-input is separately observed.',
  scope: smoke ? `home-${smokeWidth} smoke diagnostic` : 'full route/width grid',
  results, all_sampled_targets_pass: results.length === (smoke ? 1 : 12) && results.every((row) => row.pass) };
await writeFile(resolve(reports, smoke ? `interactions-phase-${phase}-smoke-${smokeWidth}.json` : `interactions-phase-${phase}.json`), JSON.stringify(output, null, 2) + '\n');
await writeFile(resolve(reports, `initial-js-phase-${phase}.json`), JSON.stringify(bundle, null, 2) + '\n');
await writeFile(resolve(reports, `hero-contrast-phase-${phase}.json`), JSON.stringify({
  method: phase === '7' ? 'WCAG relative luminance for opaque hero text and surface colour pairs; not an in-context audit'
    : 'WCAG relative luminance, all hero text colours vs every opaque gradient stop; shared CSS colours',
  results: contrast, all_pass: contrast.every((row) => row.pass),
}, null, 2) + '\n');
if (!output.all_sampled_targets_pass || !bundle.pass || !contrast.every((row) => row.pass)) process.exitCode = 1;
