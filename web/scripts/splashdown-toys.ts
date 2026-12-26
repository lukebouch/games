// node scripts/splashdown-toys.ts open                  a page with every toy in Splashdown on it, working: click to
// splat them
// node scripts/splashdown-toys.ts                       pictures of all of them, at rest and as they go off
// node scripts/splashdown-toys.ts gnome:3 'old telly'   only of these, `gnome:3` after three splats already
// The pictures go in node_modules/.cache/splashdown. The page is games/splashdown/toys/page.ts.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown');
const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const body = `<!doctype html><title>Splashdown toys</title><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/toys/page.ts')}"></script>`;
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
  plugins: [
    {
      name: 'toys',
      configureServer(s) {
        s.middlewares.use('/splashdown-toys', (_, res) => {
          res.setHeader('content-type', 'text/html');
          res.end(body);
        });
      },
    },
  ],
});
await vite.listen();
const url = vite.resolvedUrls!.local[0] + 'splashdown-toys';
if (only[0] === 'open') {
  console.log(url);
} else {
  const browser = await chromium.launch({
    args: [
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--mute-audio',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
    let failed: (e: Error) => void = () => {};
    const broken = new Promise<never>((_, no) => {
      failed = no;
    });
    broken.catch(() => {});
    page.on('pageerror', e => failed(e));
    page.on('console', m => {
      if (m.type() === 'error') console.error(m.text());
    });
    const open = async () => {
      await page.goto(url);
      await Promise.race([broken, page.waitForFunction('!!window.toys', null, { timeout: 30_000 })]);
    };
    const ages = (process.env.AGES ?? '-1,0.25,0.9,2.5').split(',').map(Number);
    await open();
    console.log('Boxes:', await page.evaluate(() => window.toys!.counts()));
    const all = only.length ? only : await page.evaluate(() => window.toys!.names);
    const save = async (name: string) => {
      const path = join(out, `toys-${name}.png`);
      await page.screenshot({ path });
      console.log(path);
    };
    if (!only.length) {
      await open();
      await page.evaluate(() => window.toys!.whole());
      await save('all');
    }
    for (let i = 0; i < all.length; i += 6) {
      await open();
      await page.evaluate(([rows, ages]) => window.toys!.sheet(rows, ages, 2), [
        all.slice(i, i + 6).map(a => {
          const [name, hits] = a.split(':');
          return { name, hits: Number(hits ?? 0) };
        }),
        ages,
      ] as const);
      await save(String(i / 6 + 1));
    }
  } finally {
    await browser.close();
    await vite.close();
  }
}
