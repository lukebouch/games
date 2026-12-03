// npm run pictures
// Draws each paintball map as the settings show it (manifest.ts): in the level editor's 3D view, from the south-east and above, without the editor's buttons.
// The pictures are kept in the repo. Run this again after changing a level, or anything that changes how the maps look. It uses the graphics card if there is one, else the processor.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { FILES } from '../games/paintball/maps/files.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'games/paintball/maps/pictures');
/** As wide as the picture is shown, 21 to 9, twice over for a sharp screen. */
const W = 1680, H = 720;
/** Turned a little from the south, looking down a little more than across. Nearer than the editor's overview, which leaves room around the map. */
const EYE = { yaw: 0.6, el: 0.55, near: 0.66 };

mkdirSync(out, { recursive: true });
const t0 = performance.now(), vite = await createServer({ configFile: join(root, 'vite.config.ts'), server: { port: 0 }, logLevel: 'warn' });
await vite.listen();
// A GPU where there is one; else ANGLE draws on the processor.
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...process.platform === 'darwin' ? ['--use-angle=metal'] : []] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto(vite.resolvedUrls!.local[0] + '?edit');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await page.waitForFunction('!!window.preview3d?.world', null, { timeout: 120_000 });
  // The view alone, filling the page.
  await page.addStyleTag({ content: '.pe-3d{position:fixed!important;inset:0!important;z-index:99999!important}.pe-planbar,.pe-planfoot,.pe-band,.pe-zone{display:none!important}' });
  for (const [i, file] of FILES.entries()) {
    await page.evaluate('window.was = window.preview3d.world');
    await page.selectOption('.pe-shipped', String(i));
    // A new world, wholly baked.
    await page.waitForFunction('window.preview3d.world && window.preview3d.world !== window.was && !document.querySelector(".pe-baking")', null, { timeout: 180_000 });
    await page.evaluate(`(e => { const p = window.preview3d, o = p.overlook(); p.eye = { ...o, yaw: e.yaw, el: e.el, dist: o.dist * e.near }; p.poke(); })(${JSON.stringify(EYE)})`);
    // Drawn once the view has been asked for, two frames on.
    await page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 300))))');
    const png = (await page.locator('.pe-3d canvas').screenshot()).toString('base64');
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
console.log(`Drew paintball's ${FILES.length} map pictures in ${Math.round((performance.now() - t0) / 1000)} s.`);
