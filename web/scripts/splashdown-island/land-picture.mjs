// node scripts/splashdown-island/land-picture.mjs [names… | name=x,y,z,lookX,lookY,lookZ[,fov[,seconds]] |
// name=@x,z,lookX,lookZ[,up]]
// With an @ it is what someone standing at x, z sees, looking `up` metres above their own eyes as far off as the point
// they look at.
// DRY=1 takes the sea away, to see how its bed lies. LIGHT=Ultra or LIGHT=Low draws them as that setting does, and
// NIGHT=1 after dark.
// Draws the draft land.mjs wrote, as the game draws it, into the same folder. `plan` is the top view with each place
// marked.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { buildLevel } from '../../games/splashdown/level.ts';
import { groundAt } from '../../engine/world.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dir = process.env.DRAFT ?? join(root, 'node_modules/.cache/splashdown/draft');
const only = process.argv.slice(2);
const level = JSON.parse(readFileSync(join(dir, 'island.json'), 'utf8'));
const { places, stops } = JSON.parse(readFileSync(join(dir, 'places.json'), 'utf8'));
if (process.env.DRY) {
  const land = level.pieces[0].set;
  land.water = land.water.filter(q => Math.abs(q[4] + 0.6) > 0.01);
  level.deep = false;
  level.surroundings.water = -40;
}
const TOP = { from: [0, 690, 1], to: [0, 0, 0], fov: 50 };
const VIEWS = {
  top: TOP,
  plan: TOP,
  whole: { from: [60, 400, 480], to: [0, 0, 20], fov: 50 },
  // What someone about to jump sees, 105 m up.
  'jump-south': { from: [-40, 105, 300], to: [-50, 0, 20], fov: 70 },
  'jump-east': { from: [320, 105, 70], to: [-40, 0, 0], fov: 62 },
  'jump-west': { from: [-330, 105, 60], to: [-60, 0, 10], fov: 66 },
  'jump-north': { from: [40, 105, -290], to: [-60, 0, 0], fov: 70 },
  // Each place close to.
  peaks: { from: [-120, 66, -70], to: [-190, 34, -170], fov: 62 },
  valley: { from: [-154, 13.5, -58], to: [-146, 24, -130], fov: 76 },
  grove: { from: [-238, 16, 30], to: [-206, 21, 6], fov: 74 },
  lake: { from: [-30, 30, 34], to: [-110, 9, -20], fov: 66 },
  springs: { from: [-66, 25, 88], to: [-100, 10, 52], fov: 66 },
  canyon: { from: [-160, 26, 146], to: [-40, 4, 130], fov: 64 },
  hoodoos: { from: [62, 27, 84], to: [18, 9, 116], fov: 62 },
  'canyon-floor': { from: [-52, 6.4, 132], to: [-10, 11, 142], fov: 78 },
  mountains: { from: [-150, 46, -118], to: [-184, 30, -150], fov: 60 },
  'lodge-hall': { from: [-191.5, 28.7, -146.5], to: [-178, 29.6, -154.5], fov: 86 },
  'lodge-gallery': { from: [-191.4, 31.8, -146], to: [-178, 29.6, -152], fov: 86 },
  'mess-hall': { from: [-76.6, 12, -67.6], to: [-66, 10.4, -73.4], fov: 86 },
  boathouse: { from: [-76, 15.5, -22], to: [-56, 12, -37], fov: 62 },
  lookout: { from: [-215, 48, -34], to: [-244, 28, -64], fov: 60 },
  mine: { from: [4, 22, 196], to: [-18, 14, 214], fov: 66 },
  trestle: { from: [-60, 34, 184], to: [-12, 14, 150], fov: 60 },
  'covered-bridge': { from: [70, 16, 52], to: [35, 3, 30], fov: 60 },
  ranger: { from: [-8, 22, 84], to: [-34, 6, 58], fov: 60 },
  campground: { from: [42, 24, -52], to: [14, 8, -76], fov: 62 },
  wreck: { from: [-250, 16, 140], to: [-282, 2, 168], fov: 60 },
  geyser: { from: [-100, 13.5, 66], to: [-119, 16, 67], fov: 66, seconds: 4.5 },
  park: { from: [150, 70, 275], to: [185, 0, 160], fov: 62 },
  'park-jump': { from: [48, 105, 30], to: [185, 0, 150], fov: 62 },
  'park-promenade': { from: [112, 3.4, 108], to: [190, 8, 140], fov: 72 },
  'park-coaster': { from: [139, 3.2, 186], to: [200, 9, 196], fov: 75 },
  'park-wheel': { from: [211, 3.4, 178], to: [240, 20, 132], fov: 74 },
  'park-square': { from: [140, 4, 172], to: [178, 3, 183], fov: 75 },
  'park-dance-hall': { from: [153.6, 3.4, 153.8], to: [170, 2.2, 143], fov: 84 },
  'main-street': { from: [64, 9.5, 80.5], to: [92, 4, 88], fov: 80 },
  town: { from: [30, 40, 120], to: [76, 0, 78], fov: 60 },
  'ball-field': { from: [96, 18, 34], to: [54, 0, -20], fov: 62 },
  lighthouse: { from: [308, 16, 66], to: [272, 8, 0], fov: 62 },
};
let world;
const stood = ([x, z, X, Z, up = 0]) => {
  world ??= buildLevel(level);
  const y = groundAt(world, x, z) + 1.65;
  return { from: [x, y, z], to: [X, y + up, Z], fov: 75 };
};
for (const o of only) {
  const [name, at] = o.split('=');
  if (at?.[0] === '@') VIEWS[name] = stood(at.slice(1).split(',').map(Number));
  else if (at) {
    const n = at.split(',').map(Number);
    VIEWS[name] = { from: n.slice(0, 3), to: n.slice(3, 6), fov: n[6] || 60, seconds: n[7] || 0 };
  }
}
const wanted = only.length ? only.map(o => o.split('=')[0]) : Object.keys(VIEWS);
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
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => console.error(e));
  const url = vite.resolvedUrls.local[0] + 'splashdown-land';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden">${process.env.DRY ? '<script>DRY = 1</script>' : ''}<script type="module" src="/@fs${join(root, 'scripts/splashdown-island/land-view.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.openLand', null, { timeout: 120_000 });
  console.log(
    'light and mesh',
    await page.evaluate(
      ([l, light, night]) => window.openLand(l, light, night),
      [level, process.env.LIGHT, !!process.env.NIGHT],
    ),
    'ms',
  );
  for (const name of wanted) {
    await page.evaluate(v => window.drawView(v), VIEWS[name]);
    if (name === 'plan')
      await page.evaluate(
        ({ places, stops }) => {
          const k = innerHeight / 2 / (690 * Math.tan((25 * Math.PI) / 180));
          const X = x => innerWidth / 2 + x * k;
          const Z = z => innerHeight / 2 + z * k;
          const poly = (p, c) =>
            `<polygon points="${p.foot.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="${c}" fill-opacity=".34" stroke="#fff" stroke-width="2"/>`;
          const say = (p, size) => `<text x="${X(p.x)}" y="${Z(p.z) + size / 3}" font-size="${size}">${p.name}</text>`;
          document.body.insertAdjacentHTML(
            'beforeend',
            `<svg id="plan" width="${innerWidth}" height="${innerHeight}" style="position:fixed;inset:0;font:800 18px sans-serif" text-anchor="middle">${places.map(p => poly(p, p.big ? '#e8402c' : '#2458d8')).join('')}${stops.map(p => poly(p, '#ffd23c')).join('')}<g fill="#fff" stroke="#1d2433" stroke-width="4" paint-order="stroke">${stops.map(p => say(p, 11)).join('')}${places.map(p => say(p, 17)).join('')}</g></svg>`,
          );
        },
        { places, stops },
      );
    const path = join(
      dir,
      `island-${name}${process.env.LIGHT ? '-' + process.env.LIGHT.toLowerCase() : ''}${process.env.NIGHT ? '-night' : ''}${process.env.DRY ? '-dry' : ''}.png`,
    );
    await page.screenshot({ path, timeout: 120_000 });
    if (name === 'plan') await page.evaluate(() => document.getElementById('plan').remove());
    console.log(path);
  }
} finally {
  await browser.close();
  await vite.close();
}
