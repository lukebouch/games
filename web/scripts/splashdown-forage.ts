// node scripts/splashdown-forage.ts                 pictures of everything that grows wild in Splashdown: unripe, ripe
// and picked, from near and far, by day and by night, and in each season
// node scripts/splashdown-forage.ts pepper clock    only of these, close up
// The pictures go in node_modules/.cache/splashdown, or OUT. The page is games/splashdown/forage/page.ts.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown');
const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const body = `<!doctype html><title>What grows wild</title><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/forage/page.ts')}"></script>`;
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
  plugins: [
    {
      name: 'forage',
      configureServer(s) {
        s.middlewares.use('/splashdown-forage', (_, res) => {
          res.setHeader('content-type', 'text/html');
          res.end(body);
        });
      },
    },
  ],
});
await vite.listen();
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1760, height: 1180 } });
  let failed: (e: Error) => void = () => {};
  const broken = new Promise<never>((_, no) => {
    failed = no;
  });
  broken.catch(() => {});
  page.on('pageerror', e => failed(e));
  await page.goto(vite.resolvedUrls!.local[0] + 'splashdown-forage');
  await Promise.race([broken, page.waitForFunction('!!window.forage', null, { timeout: 30_000 })]);
  const names = await page.evaluate(() => window.forage!.names);
  const kinds = (only.length ? only : names).map(n => names.indexOf(n)).filter(n => n >= 0);
  const save = async (
    name: string,
    across: number,
    when: number,
    how: { far?: boolean; close?: boolean; night?: boolean },
  ) => {
    const n = await page.evaluate(([k, a, w, h]) => window.forage!.sheet(k, a, w, h), [
      kinds,
      across,
      when,
      how,
    ] as const);
    const path = join(out, `forage-${name}.png`);
    await page.screenshot({ path });
    console.log(
      path,
      Object.entries(n)
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
    );
  };
  const across = Math.min(4, Math.ceil(Math.sqrt(kinds.length)));
  await save('close', across, 1, { close: true });
  if (!only.length) {
    await save('patches', 4, 1, {});
    await save('far', 4, 1, { far: true });
    await save('night', 4, 2, { night: true, close: true });
    await save('spring', 4, 0, {});
    await save('winter', 4, 3, {});
  }
} finally {
  await browser.close();
  await vite.close();
}
