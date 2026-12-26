// node scripts/splashdown-flicker.ts <outDir> [names...]
// Looks for surfaces in one place that flicker through each other (z-fighting) all over Splashdown's island, and says
// which pieces they are. Pictures of the worst go in the folder, with what flickers in red.
// A name is a place's, or a view of its own as in splashdown-picture.ts: here=x,y,z,lookX,lookY,lookZ,fov,day. DAY is
// which of skies/days.ts it is, and LEVEL is Low, Medium or High. OLD=1 is a browser that can't measure depth in
// reverse (EXT_clip_control), where far things flicker more.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { Spot } from '../games/splashdown/flicker.ts';
import type { View } from '../games/splashdown/picture.ts';
import { LOOT, PLACES } from '../games/splashdown/places.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-flicker.ts <outDir>');
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const day = Number(process.env.DAY ?? 3);
const lighting = (process.env.LEVEL ?? 'High') as View['lighting'];
const views: [string, View][] = [];
const add = (name: string, from: View['from'], to: View['to'], fov = 74) =>
  views.push([name, { from, to, fov, day, lighting }]);
for (const p of PLACES) {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const away = p.r + 12;
    add(`${slug(p.name)}-over-${i}`, [p.x + x * away, p.r * 0.5 + 12, p.z + z * away], [p.x, 4, p.z]);
  }
}
// What someone sees who stands where things lie to be picked up, looking to every side in turn.
LOOT.forEach(([x, y, z], i) => {
  const near = PLACES.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
  const a = i * 2.4;
  add(`${slug(near.name)}-spot-${i}`, [x, y + 1.65, z], [x + Math.cos(a) * 10, y + 0.6, z + Math.sin(a) * 10]);
});
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4;
  add(`jump-${i}`, [Math.cos(a) * 260, 110, Math.sin(a) * 260], [0, 0, 0]);
}
const wanted = only.flatMap(o => {
  const [name, at] = o.split('=');
  const n = at?.split(',').map(Number);
  return n
    ? [
        [
          name,
          {
            from: [n[0], n[1] === -99 ? null : n[1], n[2]],
            to: [n[3], n[4], n[5]],
            fov: n[6] || 74,
            day: n[7] ?? day,
            lighting,
          },
        ] as [string, View],
      ]
    : views.filter(v => v[0].startsWith(name));
});
const todo = only.length ? wanted : views;
const found: { name: string; share: number; spots: Spot[] }[] = [];

if (!todo.length) throw new Error('There is no view called that.');
const out = resolve(dir);
const HANDS = Number(process.env.HANDS ?? 8);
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
  await Promise.all(
    Array.from({ length: Math.min(HANDS, todo.length) }, async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      if (process.env.OLD)
        await page.addInitScript(() => {
          const get = WebGL2RenderingContext.prototype.getExtension;
          WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
            return name === 'EXT_clip_control' ? null : get.call(this, name as 'OCULUS_multiview');
          } as typeof get;
        });
      page.on('pageerror', e => console.error(e));
      page.on('console', m => {
        if (m.type() === 'error' && !m.text().includes('WebSocket')) console.error(m.text().slice(0, 2000));
      });
      const url = vite.resolvedUrls!.local[0] + 'splashdown-picture';
      const src = (f: string) => `<script type="module" src="/@fs${join(root, 'games/splashdown', f)}"></script>`;
      await page.route(url, r =>
        r.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><body style="margin:0;overflow:hidden">${src('picture.ts')}${src('flicker.ts')}`,
        }),
      );
      await page.goto(url);
      await page.waitForFunction('!!window.drawView && !!window.flicker', null, { timeout: 120_000 });
      for (let v; (v = todo.shift());) {
        const { png, ...r } = await page.evaluate(v => window.flicker(v), v[1]);
        if (r.share > 0.0002 || process.env.ALL) writeFileSync(join(out, `${v[0]}.png`), Buffer.from(png, 'base64'));
        found.push({ name: v[0], ...r });
      }
    }),
  );
} finally {
  await browser.close();
  await vite.close();
}
found.sort((a, b) => b.share - a.share);
writeFileSync(join(out, 'found.json'), JSON.stringify(found, null, 1));
for (const f of found.slice(0, 30)) console.log(`${(f.share * 100).toFixed(3)}% ${f.name}`);
console.log(`${found.filter(f => f.share > 0.0002).length} of ${found.length} views flicker.`);
