// Browser evidence against the production preview. No keys or real personal data.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'frontend/package.json'));
const { chromium } = require('playwright');
const live = process.argv.includes('--live');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 900 } });
const loaded = new Set();
page.on('response', (response) => {
  const path = new URL(response.url()).pathname;
  if (path.endsWith('.js')) loaded.add(path);
});
const result = {
  command: `node scripts/phase5-smoke.mjs${live ? ' --live' : ''}`,
  measured_at: new Date().toISOString(),
  build_hash: createHash('sha256').update(await readFile(resolve(root, 'frontend/dist/index.html'))).digest('hex'),
};
try {
  await page.goto('http://127.0.0.1:4173/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  const assets = [];
  for (const path of [...loaded].sort()) {
    const contents = await readFile(resolve(root, `frontend/dist${path}`));
    assets.push({ path, gzip_bytes: gzipSync(contents).length });
  }
  result.initial_js = {
    assets, gzip_bytes: assets.reduce((sum, asset) => sum + asset.gzip_bytes, 0),
    budget_bytes: 120000, lazy_assistant_loaded: assets.some((asset) => asset.path.includes('Assistant-')),
  };
  result.initial_js.pass = result.initial_js.gzip_bytes < result.initial_js.budget_bytes
    && !result.initial_js.lazy_assistant_loaded;
  if (live) {
    await page.getByRole('button', { name: 'Ask AI' }).first().click();
    const dialog = page.getByRole('dialog', { name: /Ask GullyMobiles AI/ });
    await dialog.getByLabel('Ask a question').fill('What is the price and camera of Aarvya Roshni?');
    await dialog.getByRole('button', { name: 'Send' }).click();
    await page.waitForFunction(() => {
      const status = document.querySelector('[role="dialog"] [role="status"]');
      return status?.textContent?.includes('complete') || status?.textContent?.includes('could not');
    }, null, { timeout: 45000 });
    const status = await dialog.getByRole('status').textContent();
    const response = await dialog.locator('.chat-assistant').last().innerText().catch(() => '');
    result.live_chat = { status, response, pass: status === 'Assistant answer complete.' && Boolean(response) };
  }
} catch (error) {
  result.error = error instanceof Error ? error.name : 'UnknownError';
} finally {
  await browser.close();
}
await writeFile(resolve(root, 'docs/reports/phase-5-website-smoke.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
if (!result.initial_js?.pass || (live && !result.live_chat?.pass) || result.error) process.exitCode = 1;
