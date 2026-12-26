// node scripts/splashdown-band-looks.ts              pictures of every instrument about Splashdown's island (band/), as
// it was left and as it is played, and of every way there is to sit
// node scripts/splashdown-band-looks.ts guitar swing  only of these, from the front, the side and behind
// The pictures go in node_modules/.cache/splashdown, or OUT. The page is games/splashdown/band/page.ts.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown');
const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const body = `<!doctype html><title>The band</title><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/band/page.ts')}"></script>`;
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
  plugins: [
    {
      name: 'band',
      configureServer(s) {
        s.middlewares.use('/splashdown-band', (_, res) => {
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
  await page.goto(vite.resolvedUrls!.local[0] + 'splashdown-band');
  await Promise.race([broken, page.waitForFunction('!!window.band', null, { timeout: 30_000 })]);
  const { kinds, poses } = await page.evaluate(() => ({ kinds: window.band!.kinds, poses: window.band!.poses }));
  const save = async (name: string, what: string[], across: number, how: object) => {
    const n = await page.evaluate(([w, a, h]) => window.band!.sheet(w, a, h), [what, across, how] as const);
    const path = join(out, `band-${name}.png`);
    await page.screenshot({ path });
    console.log(
      path,
      Object.entries(n)
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
    );
  };
  if (only.length) {
    for (const [name, turn] of [
      ['front', 0.35],
      ['side', -1.4],
      ['back', 2.7],
    ] as const)
      await save(name, only, 4, { turn, near: 3.6 });
  } else {
    await save('play', kinds.slice(0, 5), 4, {});
    await save('play2', kinds.slice(5), 4, {});
    await save('sit', poses.slice(0, 5), 4, {});
    await save('sit2', poses.slice(5), 4, {});
    await save('far', [...kinds], 8, { far: true, near: 9, ways: 2 });
  }
} finally {
  await browser.close();
  await vite.close();
}
