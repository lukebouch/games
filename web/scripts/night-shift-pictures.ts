// npm run museums. Draw the settings pictures with the same floor, cases and exits as the match.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'games/night-shift/maps/pictures');
const vite = await createServer({
  root,
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { port: 0, watch: null, hmr: false },
});
const browser = await chromium.launch();
try {
  await vite.listen();
  const page = await browser.newPage();
  const url = vite.resolvedUrls!.local[0] + 'museum';
  await page.route(url, r => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }));
  await page.goto(url);
  const pictures = await page.evaluate(async base => {
    const { maps } = (await import(base + 'maps/index.ts')) as typeof import('../games/night-shift/maps/index.ts');
    const paint = (await import(base + 'paint.ts')) as typeof import('../games/night-shift/paint.ts');
    const { fossil } = (await import(base + 'rules.ts')) as typeof import('../games/night-shift/rules.ts');
    return maps.map(m => {
      const c = document.createElement('canvas');
      const tile = 32;
      c.width = m.W * tile;
      c.height = m.H * tile;
      const g = c.getContext('2d')!;
      g.scale(tile, tile);
      paint.paintMuseum(g, m);
      paint.paintBars(g, m, 0);
      for (const [i, { x, y }] of m.cases.entries()) {
        if (i === fossil(m)) paint.paintFossil(g, { x: x + 0.24, y }, { x: x - 0.52, y }, 1.28);
        else paint.paintLoot(g, i, x, y - 0.1, 0.82);
      }
      return c.toDataURL('image/webp', 0.9).split(',')[1];
    });
  }, '/games/night-shift/');
  mkdirSync(out, { recursive: true });
  pictures.forEach((picture, i) => writeFileSync(join(out, i + '.webp'), Buffer.from(picture, 'base64')));
} finally {
  await browser.close();
  await vite.close();
}
