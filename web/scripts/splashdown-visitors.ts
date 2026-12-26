// node scripts/splashdown-visitors.ts <folder> [visitor…] or visitor=x,y,z,lookX,lookY,lookZ[,fov[,seconds since it was
// painted]]
// Draws Splashdown's visitors on a level field, as the game draws them, to look at after changing one: from the front,
// a corner, the air, far off, and wherever is asked.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { VISITORS } from '../games/splashdown/visitors/visitors.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, ...asked] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-visitors.ts <folder>');
const VIEWS: Record<string, number[]> = {
  front: [3, 2.2, 21, 0, 3.6, 0, 74],
  corner: [-17, 9, 17, 0, 2.5, 0, 62],
  back: [15, 6, -18, 0, 2.5, 0, 66],
  air: [9, 40, 22, 0, 0, 0, 44],
  far: [-34, 9, 60, 0, 4, 0, 34],
};
const shots = (asked.length ? asked : VISITORS.map(v => v.id)).flatMap(a => {
  const [id, at] = a.split('=');
  return at
    ? [{ id, name: 'asked', at: at.split(',').map(Number) }]
    : Object.entries(VIEWS).map(([name, at]) => ({ id, name, at }));
});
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
  const [width, height] = (process.env.SIZE ?? '1100x700').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => console.error(e));
  page.on('console', m => {
    if (m.type() === 'error') console.log(m.text());
  });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-visitors';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/visitors/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.drawVisitor', null, { timeout: 120_000 });
  const n = new Map<string, number>();
  for (const { id, name, at } of shots) {
    const i = (n.get(id + name) ?? 0) + 1;
    n.set(id + name, i);
    const told = await page.evaluate(
      `window.drawVisitor(${JSON.stringify(id)}, ${JSON.stringify(at.slice(0, 3))}, ${JSON.stringify(at.slice(3, 6))}, ${at[6] || 70}, 2, ${at[7] ?? 1e9})`,
    );
    const path = join(out, `${id}-${name}${name === 'asked' ? i : ''}.png`);
    await page.screenshot({ path });
    if (i === 1 && (name === 'front' || name === 'asked')) console.log(told);
    console.log(path);
  }
} finally {
  await browser.close();
  await vite.close();
}
