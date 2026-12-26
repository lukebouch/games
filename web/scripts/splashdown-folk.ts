// node scripts/splashdown-folk.ts, or node scripts/splashdown-folk.ts parade far 6.0 close-6.0 for only those pictures
// Draws the people who live on Splashdown's island, each at everything they do, with games/splashdown/folk/page.ts, to
// look at after changing one. The pictures go in node_modules/.cache/splashdown, or OUT.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown');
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
  const page = await browser.newPage({ viewport: { width: 1500, height: 820 } });
  page.on('pageerror', e => console.error(e));
  const url = vite.resolvedUrls!.local[0] + 'splashdown-folk';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/folk/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.folk', null, { timeout: 60_000 });
  console.log(`Boxes near, a way off and far:\n${(await page.evaluate(() => window.folk!.counts())).join('\n')}`);
  const only = process.argv.slice(2);
  const wants = (name: string) => !only.length || only.includes(name);
  const save = async (name: string) => {
    const path = join(out, `folk-${name}.png`);
    await page.locator('canvas').screenshot({ path });
    console.log(path);
  };
  if (wants('parade')) {
    await page.evaluate(() => window.folk!.parade());
    await save('parade');
  }
  if (wants('far')) {
    await page.evaluate(() => window.folk!.parade(60, 2));
    await save('far');
  }
  if (wants('off')) {
    await page.evaluate(() => window.folk!.parade(34, 1));
    await save('off');
  }
  if (wants('ways')) {
    await page.evaluate(() => window.folk!.ways());
    await save('ways');
  }
  for (const who of await page.evaluate(() => window.folk!.who)) {
    const [i, n] = who.split('.').map(Number);
    if (wants(who)) {
      await page.evaluate(([i, n]) => window.folk!.sheet(i, n), [i, n]);
      await save(who);
    }
    if (!n && wants(`home-${i}`)) {
      await page.evaluate(i => window.folk!.home(i), i);
      await save(`home-${i}`);
    }
    if (!n && only.includes(`night-${i}`)) {
      await page.evaluate(i => window.folk!.home(i, undefined, true), i);
      await save(`night-${i}`);
    }
    if (!n && only.includes(`bed-${i}`)) {
      await page.evaluate(i => window.folk!.lying(i), i);
      await save(`bed-${i}`);
    }
    if (wants(`close-${who}`)) {
      await page.evaluate(([i, n]) => window.folk!.close(i, n), [i, n]);
      await save(`close-${who}`);
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
