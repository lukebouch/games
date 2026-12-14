// npm run pictures, or npm run pictures -- old-town midtown for only those maps
// Draws each paintball map as the settings show it (manifest.ts): from the south-east and above, with maps/picture.ts.
// The pictures are kept in the repo. Run this again after changing a level, or anything that changes how the maps look. It uses the graphics card if there is one, else the processor.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { Eye } from '../games/paintball/maps/picture.ts';
import { FILES } from '../games/paintball/maps/files.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'games/paintball/maps/pictures');
/** As wide as the picture is shown, 21 to 9, twice over for a sharp screen. */
const W = 1680, H = 720;
/** Turned a little from the south, looking down a little more than across. Nearer than would keep the whole map in sight. */
const EYE = { yaw: 0.6, el: 0.55, near: 0.66 };
/** Maps drawn otherwise, by file: `cut` opens an indoor map at a height, so its rooms show rather than its roof. */
const OWN: Record<string, Partial<Eye>> = {
  'lantern-express': { yaw: 0.28, el: 0.49, near: 0.68 },
  'adventure-island': { yaw: 0.23, el: 0.55, near: 0.88 },
};

mkdirSync(out, { recursive: true });
const t0 = performance.now(), vite = await createServer({ configFile: join(root, 'vite.config.ts'), server: { port: 0 }, logLevel: 'warn' });
await vite.listen();
// A GPU where there is one; else ANGLE draws on the processor.
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...process.platform === 'darwin' ? ['--use-angle=metal'] : []] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // A bare page of the dev server's own, with only the map on it.
  const url = vite.resolvedUrls!.local[0] + 'paintball-picture';
  await page.route(url, r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/paintball/maps/picture.ts')}"></script>` }));
  await page.goto(url);
  await page.waitForFunction('!!window.drawMap', null, { timeout: 120_000 });
  const only = process.argv.slice(2);
  for (const [i, file] of FILES.entries()) {
    if (only.length && !only.includes(file)) continue;
    const t = performance.now();
    await page.evaluate(`window.drawMap(${i}, ${JSON.stringify({ ...EYE, ...OWN[file] })})`);
    console.log(`${file}: ${Math.round((performance.now() - t) / 1000)} s`);
    const png = (await page.locator('canvas:visible').screenshot()).toString('base64');
    const webp = await page.evaluate(async png => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = new OffscreenCanvas(img.width, img.height);
      c.getContext('2d')!.drawImage(img, 0, 0);
      const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.78 })).arrayBuffer());
      let s = '';
      for (const x of b) s += String.fromCharCode(x);
      return btoa(s);
    }, png);
    writeFileSync(join(out, `${file}.webp`), Buffer.from(webp, 'base64'));
  }
} finally {
  await browser.close();
  await vite.close();
}
console.log(`Drew paintball's map pictures in ${Math.round((performance.now() - t0) / 1000)} s.`);
