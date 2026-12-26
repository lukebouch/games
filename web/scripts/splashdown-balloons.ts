// node scripts/splashdown-balloons.ts, or node scripts/splashdown-balloons.ts front holes for only those pictures
// Draws Splashdown's hot-air balloons with games/splashdown/balloons/page.ts, to look at after changing one. The
// pictures go in node_modules/.cache/splashdown, or OUT.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown');
const only = process.argv.slice(2);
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
  const page = await browser.newPage({ viewport: { width: 1600, height: 820 } });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-balloons';
  page.on('pageerror', e => console.error(e));
  page.on('console', m => {
    if (m.type() === 'error') console.error(m.text().slice(0, 2000));
  });
  await page.route(
    u => u.pathname.endsWith('splashdown-balloons'),
    r =>
      r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/balloons/page.ts')}"></script>`,
      }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.balloons', null, { timeout: 60_000 });
  const save = async (name: string, from: number, n: number, how: object = {}) => {
    if (only.length && !only.includes(name.split('-')[0])) return;
    const tris = await page.evaluate(([f, n, h]) => window.balloons!.show(f, n, h), [from, n, how] as const);
    const path = join(out, `balloons-${name}.png`);
    await page.locator('canvas').screenshot({ path });
    console.log(path, tris.join(' '));
  };
  for (let i = 0; i < 16; i += 4) {
    await save(`front-${i / 4 + 1}`, i, 4);
    await save(`back-${i / 4 + 1}`, i, 4, { yaw: 2.7 });
  }
  await save('holes', 0, 3, { holes: 7, lit: 1 });
  await save('far', 4, 8, { far: true, eye: [0, 10, -90], gap: 14 });
  await save('basket', 1, 3, { eye: [0, 3.4, -8], to: [0, 1.6, 0], gap: 4.4, lit: 1 });
  await save('inside', 1, 1, { eye: [0.3, 2.2, 0.5], to: [0, 9, -1], fov: 80, holes: 3, lit: 0.4 });
} finally {
  await browser.close();
  await vite.close();
}
