// node scripts/splashdown-picture.ts <outDir> [names...]
// Draws previews of Splashdown's island into a folder, as the game draws it: all of it, what a jumper sees, and each
// place close to.
// Name some to draw only those. A name with numbers is a view of its own: here=x,y,z,lookX,lookY,lookZ,fov,day (the
// last two may be left out). A height of -99 is a pair of eyes over the ground there
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { View } from '../games/splashdown/picture.ts';
import { PLACES } from '../games/splashdown/places.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-picture.ts <outDir>');
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const VIEWS: Record<string, View> = {
  whole: { from: [0, 470, 455], to: [0, 0, 30], fov: 52 },
  top: { from: [0, 690, 1], to: [0, 0, 0], fov: 50 },
  'jump-west': { from: [250, 105, 60], to: [0, 0, -10], fov: 74 },
  'jump-south': { from: [-40, 105, -250], to: [20, 0, 0], fov: 74 },
  'jump-east': { from: [-240, 105, 120], to: [0, 0, 20], fov: 74 },
  'jump-north': { from: [60, 105, 260], to: [0, 0, 20], fov: 74 },
};
// Each place from the side nearer the middle of the island, with the sea behind it.
for (const p of PLACES) {
  const far = Math.hypot(p.x, p.z);
  const [x, z] = far < 60 ? [0.45, 0.9] : [-p.x / far, -p.z / far];
  const away = p.r * 1.45 + 18;
  VIEWS[slug(p.name)] = { from: [p.x + x * away, p.r * 0.6 + 14, p.z + z * away], to: [p.x, 2, p.z] };
}
for (const o of only) {
  const [name, at] = o.split('=');
  if (at) {
    const n = at.split(',').map(Number);
    VIEWS[name] = {
      from: [n[0], n[1] === -99 ? null : n[1], n[2]],
      to: [n[3], n[4], n[5]],
      fov: n[6] || 60,
      ...(n.length > 7 ? { day: n[7] } : {}),
    };
  }
}
const wanted = only.length ? only.map(o => o.split('=')[0]) : Object.keys(VIEWS);
for (const name of wanted) {
  if (!VIEWS[name]) throw new Error(`There is no view called ${name}. There are: ${Object.keys(VIEWS).join(', ')}`);
}

const out = resolve(dir);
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
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => console.error(e));
  // Shaders that don't compile only say so here.
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('WebSocket')) console.error(m.text().slice(0, 2000));
  });
  // A bare page of the dev server's own, with only the island on it.
  const url = vite.resolvedUrls!.local[0] + 'splashdown-picture';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/picture.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.drawView', null, { timeout: 120_000 });
  for (const name of wanted) {
    await page.evaluate(`window.drawView(${JSON.stringify(VIEWS[name])})`);
    const path = join(out, `island-${name}.png`);
    await page.locator('canvas').screenshot({ path, timeout: 120_000 });
    console.log(path);
  }
} finally {
  await browser.close();
  await vite.close();
}
