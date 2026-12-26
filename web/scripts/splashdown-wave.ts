// node scripts/splashdown-wave.ts <folder> <shots.json>
// Pictures of Splashdown's great wave from anywhere, at any second of it, without playing a match to get there.
// shots.json has { "from": 0 to 15, "size": 1, "lighting": "Auto", "shots": { "name": { "at": 45, "from": [x, y, z],
// "to": [x, y, z], "fov": 74 } } }, taken in the order of their seconds.
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { Shot } from '../games/splashdown/wave/pictures.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, file] = process.argv.slice(2);
if (!dir || !file) {
  console.error('Say which folder to draw into, and which shots to take.');
  process.exit(1);
}
const out = resolve(dir);
const {
  from = 8,
  size = 1,
  lighting = 'Auto',
  shots,
} = JSON.parse(readFileSync(file, 'utf8')) as {
  from?: number;
  size?: number;
  lighting?: string;
  shots: Record<string, Shot>;
};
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
    '--enable-unsafe-webgpu',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const [width, height] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => console.error(e));
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 1500));
  });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-wave';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/wave/pictures.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.wave', null, { timeout: 120_000 });
  await page.evaluate(`wave.open(${from}, ${size}, ${JSON.stringify(lighting)})`);
  for (const [name, shot] of Object.entries(shots).sort((a, b) => a[1].at - b[1].at)) {
    await page.evaluate(`wave.shoot(${JSON.stringify(shot)})`);
    const path = join(out, `${name}.png`);
    await page.screenshot({ path, timeout: 120_000 });
    console.log(path, process.env.COST ? JSON.stringify(await page.evaluate('wave.cost()')) : '');
  }
} finally {
  await browser.close();
  await vite.close();
}
