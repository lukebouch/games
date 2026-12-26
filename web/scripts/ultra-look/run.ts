// Dev only. node scripts/ultra-look/run.ts <out dir> <lighting> <map ids, comma> [day|night|both]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const [out, lighting = 'Ultra', ids = '0', when = 'day'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  cacheDir: process.env.VITE_CACHE,
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
});
await vite.listen();
const browser = await chromium.launch({
  args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=metal'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning')
      console.log('[page]', process.env.FULL ? m.text() : m.text().slice(0, 400));
  });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  // NO_GPU=1 hides WebGPU, so three falls back to its WebGL 2 backend.
  if (process.env.NO_GPU)
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined });
    });
  const url = vite.resolvedUrls!.local[0] + 'ultra-look';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'scripts/ultra-look/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.ready', null, { timeout: 120_000 });
  for (const id of ids.split(',').map(Number)) {
    for (const night of when === 'both' ? [false, true] : [when === 'night']) {
      const eyes = (await page.evaluate(`spots(${id})`)) as unknown[];
      for (const [i, eye] of eyes.entries()) {
        const t = performance.now();
        const stats = await page.evaluate(`look(${id}, ${night}, ${JSON.stringify(lighting)}, ${JSON.stringify(eye)})`);
        const file = join(out, `${id}-${night ? 'night' : 'day'}-${i}.png`);
        await page.screenshot({ path: file });
        console.log(file, Math.round(performance.now() - t) + 'ms', JSON.stringify(stats));
      }
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
