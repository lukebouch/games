// node scripts/splashdown-models.ts, or node scripts/splashdown-models.ts loot smock cards for only those pictures
// Draws Splashdown's plane, parachutes, loot, smock and how to play with games/splashdown/models-page.ts, to look at
// after changing them. The pictures go in node_modules/.cache/splashdown.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'node_modules/.cache/splashdown');
mkdirSync(out, { recursive: true });
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
});
await vite.listen();
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => console.error(e));
  page.on('console', m => {
    if (process.env.LOUD || m.type() === 'error') console.error(m.text().slice(0, 1500));
  });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-models';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/models-page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.models', null, { timeout: 60_000 });
  const only = process.argv.slice(2);
  if (!only.length || only.includes('counts'))
    console.log('Boxes:', await page.evaluate(() => window.models!.counts()));
  for (const name of await page.evaluate(() => window.models!.names)) {
    if (only.length && !only.includes(name)) continue;
    await page.evaluate(n => window.models!.show(n), name);
    const path = join(out, `models-${name}.png`);
    await page.locator('canvas').screenshot({ path });
    console.log(path);
  }
  for (let i = 0; i < 6; i++) {
    if (only.length && !only.includes('cards')) continue;
    await page.evaluate(n => window.models!.card(n), i);
    const path = join(out, `models-card-${i + 1}.png`);
    await page.screenshot({ path, clip: { x: 0, y: 0, width: 1280, height: 720 } });
    console.log(path);
  }
} finally {
  await browser.close();
  await vite.close();
}
