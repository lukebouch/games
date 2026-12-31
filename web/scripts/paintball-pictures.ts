// npm run pictures, or npm run pictures -- old-town mill-creek for only those maps
// Draws each paintball map as the settings show it (manifest.ts): from above, with maps/picture.ts.
// The pictures are kept in the repo. Run this again after changing a level, or anything that changes how the maps look.
// It uses the graphics card if there is one, else the processor.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { Eye } from '../games/paintball/maps/picture.ts';
import { FILES } from '../games/paintball/maps/files.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'games/paintball/maps/pictures');
/** As wide as the picture is shown, 21 to 9, twice over for a sharp screen. */
const W = 1680;
const H = 720;
/**
 * Turned a little from the south, looking down a little more than across. Nearer than would keep the whole map in
 * sight.
 */
const EYE = { yaw: 0.6, el: 0.55, near: 0.66 };
/** Keep the signature building and the routes around it on the same plane of focus. */
const OWN: Record<string, Partial<Eye>> = {
  'old-town': { yaw: -0.24, el: 0.45, near: 0.475, focus: [0, 3, 0] },
  'fort-paintball': { yaw: 0.37, el: 0.415, near: 0.412, focus: [0, 6, 2] },
  'mill-creek': { yaw: 1.08, el: 0.448, near: 0.55, focus: [16, 2, -13] },
  'castle-creek': { yaw: 0.4, el: 0.437, near: 0.395, focus: [0, 7, 0] },
  'lakeside-camp': { yaw: 1.284, el: 0.471, near: 0.476, focus: [0, 1, -3] },
  'alpine-pass': { yaw: -1.38, el: 0.43, near: 0.478, focus: [0, 13, 0] },
  'harbour-town': { yaw: 0.48, el: 0.447, near: 0.409, focus: [0, 4, 0] },
  'pirate-cove': { yaw: 0.56, el: 0.45, near: 0.49, focus: [0, 3, 0] },
  'adventure-island': { yaw: 0.17, el: 0.463, near: 0.881, focus: [0, 6, 0] },
  'lantern-express': { yaw: 0.25, el: 0.383, near: 0.357, focus: [0, 5, 0] },
  'gold-rush-gulch': { yaw: -0.53, el: 0.454, near: 0.501, focus: [-1, 3, 0] },
  'dragons-keep': { yaw: -0.11, el: 0.25, near: 0.585, focus: [0, 13.5, -3] },
  'operation-sandcastle': { yaw: -0.16, el: 0.384, near: 0.38, focus: [0, 5.25, 1] },
  'blast-off': { yaw: -0.32, el: 0.18, near: 0.4, focus: [1.5, 14.5, -19] },
  'deep-freeze': { yaw: -0.32, el: 0.31, near: 0.47, focus: [0, 8, -15] },
  soundcheck: { yaw: 1.26, el: 0.09, near: 0.38, focus: [-6, 7.5, -14] },
  'gumball-grove': { yaw: -0.43, el: 0.122, near: 0.319, focus: [0, 12, -19] },
  'skyline-gardens': { yaw: -0.43, el: 0.3, near: 0.382, focus: [0, 8, 0] },
};

mkdirSync(out, { recursive: true });
const t0 = performance.now();
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
});
await vite.listen();
// A GPU where there is one; else ANGLE draws on the processor.
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // A bare page of the dev server's own, with only the map on it.
  const url = vite.resolvedUrls!.local[0] + 'paintball-picture';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/paintball/maps/picture.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.drawMap', null, { timeout: 120_000 });
  const only = process.argv.slice(2);
  for (const [i, file] of FILES.entries()) {
    if (only.length && !only.includes(file)) continue;
    const t = performance.now();
    await page.evaluate(`window.drawMap(${i}, ${JSON.stringify({ ...EYE, ...OWN[file] })})`);
    // The GPU can still be resolving the last tiles long after the page
    // has submitted them. Wait for the finished canvas before encoding.
    const png = (await page.locator('canvas:visible').screenshot({ timeout: 300_000 })).toString('base64');
    const webp = await page.evaluate(async png => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
      const c = new OffscreenCanvas(img.width, img.height);
      c.getContext('2d')!.drawImage(img, 0, 0);
      const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.78 })).arrayBuffer());
      let s = '';
      for (const x of b) s += String.fromCharCode(x);
      return btoa(s);
    }, png);
    writeFileSync(join(out, `${file}.webp`), Buffer.from(webp, 'base64'));
    console.log(`${file}: ${Math.round((performance.now() - t) / 1000)} s`);
  }
} finally {
  await browser.close();
  await vite.close();
}
console.log(`Drew paintball's map pictures in ${Math.round((performance.now() - t0) / 1000)} s.`);
