// node scripts/splashdown-dress.ts <folder> <state>[+state…] [name=x,y,z,lookX,lookY,lookZ[,fov[,day[,seconds since it
// was hit]]]…]
// Draws places on Splashdown's island in a state they may be found in (games/splashdown/dress/places.ts), as the game
// draws them, to look at after changing one: from round about, far off and the air, or wherever is asked. A height of
// -99 is a pair of eyes over the ground there.
// DAY is which of skies/days.ts DAYS it is, 3 if left out, NEAR leaves out what is further off than that many metres,
// which is quicker, and SIZE is how big the pictures are.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { named, statesOf } from '../games/splashdown/dress/deal.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, which = '', ...asked] = process.argv.slice(2);
const ids = which.split('+');
const state = statesOf(named(ids))[0];
if (!dir || !state)
  throw new Error('Say which folder to draw into, and which state: node scripts/splashdown-dress.ts <folder> <state>');
const [X, Y, Z] = state.at;
const R = state.r;
const VIEWS: Record<string, number[]> = {
  south: [X + R * 0.4, Y + 4, Z + R * 1.15, X, Y + 2, Z, 62],
  north: [X - R * 0.7, Y + 7, Z - R * 1.1, X, Y + 1, Z, 62],
  air: [X + R * 0.6, Y + R * 2.4, Z + R * 1.6, X, Y, Z, 44],
  far: [X - 90, Y + 22, Z + 80, X, Y + 3, Z, 40],
};
const shots = asked.length
  ? asked.map(a => {
      const [name, at] = a.split('=');
      return [name, at.split(',').map(Number)] as const;
    })
  : Object.entries(VIEWS);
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
  const url = vite.resolvedUrls!.local[0] + 'splashdown-dress';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/dress/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.drawDress', null, { timeout: 120_000 });
  let said = '';
  for (const [name, at] of shots) {
    const told = (await page.evaluate(
      `window.drawDress(${JSON.stringify({ ids, day: at[7] ?? Number(process.env.DAY ?? 3), from: at.slice(0, 3), to: at.slice(3, 6), fov: at[6] || 62, t: 2, since: at[8] ?? 1e9, near: Number(process.env.NEAR ?? 0) || undefined })})`,
    )) as string;
    if (told !== said) console.log((said = told));
    const path = join(out, `${ids[0]}-${name}.png`);
    await page.screenshot({ path });
    console.log(path);
  }
} finally {
  await browser.close();
  await vite.close();
}
