// npm run houses. Photograph each furnished house using the match renderer, without the clipboard or crew.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { testMatch } from '../kit/testing/match.ts';
import { movingDay } from '../games/moving-day/match.ts';
import { HOUSE_NAMES } from '../games/moving-day/houses/names.ts';
import type { View } from '../games/moving-day/rules.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'games/moving-day/houses/pictures');
const pictures = HOUSE_NAMES.map((_, house): View => {
  const view: View = testMatch(movingDay, 5, { house, robots: 0, notes: 0 }, { seed: 9 + house }).view();
  view.world.movers = [];
  return view;
});
const server = await createServer({
  root,
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: ['three', 'three/addons/utils/BufferGeometryUtils.js'] },
  server: { port: 0, watch: null, hmr: false, host: '127.0.0.1' },
});
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  await server.listen();
  const url = server.resolvedUrls!.local[0] + 'moving-day';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await page.route(url, route => route.fulfill({ body: '<!doctype html>', contentType: 'text/html' }));
  await page.goto(url);
  const photos = await page.evaluate(
    async ({ path, views }) => {
      const { Scene } = (await import(path)) as typeof import('../games/moving-day/scene.ts');
      const canvas = document.body.appendChild(document.createElement('canvas'));
      canvas.style.cssText = 'width:1280px;height:800px';
      const scene = new Scene(canvas, false);
      scene.graphics = 'High';
      const small = document.createElement('canvas');
      small.width = 640;
      small.height = 400;
      const ink = small.getContext('2d')!;
      ink.imageSmoothingQuality = 'high';
      try {
        return views.map(view => {
          scene.frame(view.world, view, 1 / 60, 0);
          if (scene.lost) throw Error('Lost the graphics context');
          ink.drawImage(canvas, 0, 0, small.width, small.height);
          return small.toDataURL('image/webp', 0.84).split(',')[1];
        });
      } finally {
        scene.dispose();
      }
    },
    { path: '/games/moving-day/scene.ts', views: pictures },
  );
  mkdirSync(out, { recursive: true });
  for (const [i, data] of photos.entries()) {
    writeFileSync(join(out, i + '.webp'), Buffer.from(data, 'base64'));
    console.log(HOUSE_NAMES[i]);
  }
} finally {
  await browser.close();
  await server.close();
}
