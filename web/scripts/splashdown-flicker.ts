// node scripts/splashdown-flicker.ts <outDir> [names...]
// Looks for surfaces in one place that flicker through each other (z-fighting) all over Splashdown's island, and says
// which pieces they are. Pictures of the worst go in the folder, with what flickers in red, or of them all with ALL=1.
// A name is a place's, or a view of its own as in splashdown-picture.ts: here=x,y,z,lookX,lookY,lookZ,fov,day. DAY is
// which of skies/days.ts it is, and LEVEL is Low, Medium or High. OLD=1 is a browser that can't measure depth in
// reverse (EXT_clip_control), where far things flicker more. HANDS is how many views it looks at at once.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { Spot } from '../games/splashdown/flicker.ts';
import type { View } from '../games/splashdown/picture.ts';
import { LOOT, PLACES } from '../games/splashdown/places.ts';
import { folder, named, openBrowser, openPage, serveBare, type Look } from './browser.ts';
import { slug, viewOf } from './splashdown-views.ts';

const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-flicker.ts <outDir>');
const day = Number(process.env.DAY ?? 3);
const lighting = (process.env.LEVEL ?? 'High') as View['lighting'];
const HANDS = Number(process.env.HANDS ?? 8);
const FOV = 74;
/** The share of a picture that has to flicker for anyone to notice. */
const SEEN = 0.0002;

type Named = { name: string; view: View };
const from = (name: string, from: View['from'], to: View['to']): Named => ({
  name,
  view: { from, to, fov: FOV, day, lighting },
});

/** Down on each place, from four sides. */
const overPlaces = PLACES.flatMap(place =>
  Array.from({ length: 4 }, (_, i) => {
    const angle = (i * Math.PI) / 2 + 0.4;
    const away = place.r + 12;
    return from(
      `${slug(place.name)}-over-${i}`,
      [place.x + Math.cos(angle) * away, place.r * 0.5 + 12, place.z + Math.sin(angle) * away],
      [place.x, 4, place.z],
    );
  }),
);
/** What someone sees who stands where things lie to be picked up, looking to every side in turn. */
const amongLoot = LOOT.map(([x, y, z], i) => {
  const away = (place: (typeof PLACES)[number]) => Math.hypot(place.x - x, place.z - z);
  const nearest = PLACES.reduce((a, b) => (away(a) < away(b) ? a : b));
  const angle = i * 2.4;
  return from(
    `${slug(nearest.name)}-spot-${i}`,
    [x, y + 1.65, z],
    [x + Math.cos(angle) * 10, y + 0.6, z + Math.sin(angle) * 10],
  );
});
const jumping = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4;
  return from(`jump-${i}`, [Math.cos(angle) * 260, 110, Math.sin(angle) * 260], [0, 0, 0]);
});
const views = [...overPlaces, ...amongLoot, ...jumping];

const asked = only
  .map(named)
  .flatMap(({ name, numbers }): Named[] =>
    numbers
      ? [{ name, view: { day, ...viewOf(numbers, FOV), lighting } }]
      : views.filter(view => view.name.startsWith(name)),
  );
const todo = only.length ? asked : views;
if (!todo.length) throw new Error('There is no view called that.');
const out = folder(dir);

const hideReversedDepth = (page: Page) =>
  page.addInitScript(() => {
    const get = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === 'EXT_clip_control' ? null : get.call(this, name as 'OCULUS_multiview');
    } as typeof get;
  });
const look: Look = {
  name: 'splashdown-picture',
  files: ['games/splashdown/picture.ts', 'games/splashdown/flicker.ts'],
  ready: ['drawView', 'flicker'],
  size: [1280, 720],
  before: async page => {
    if (process.env.OLD) await hideReversedDepth(page);
  },
};

const found: { name: string; share: number; spots: Spot[] }[] = [];
const served = await serveBare(look);
const browser = await openBrowser();
/** Takes on one view after another in a page of its own, until there are none. */
async function lookOn() {
  const page = await openPage(browser, served.url, look);
  for (let next = todo.shift(); next; next = todo.shift()) {
    const { png, ...flickers } = await page.evaluate(view => window.flicker(view), next.view);
    if (flickers.share > SEEN || process.env.ALL)
      writeFileSync(join(out, `${next.name}.png`), Buffer.from(png, 'base64'));
    found.push({ name: next.name, ...flickers });
  }
}
try {
  await Promise.all(Array.from({ length: Math.min(HANDS, todo.length) }, lookOn));
} finally {
  await browser.close();
  await served.close();
}
found.sort((a, b) => b.share - a.share);
writeFileSync(join(out, 'found.json'), JSON.stringify(found, null, 1));
for (const { name, share } of found.slice(0, 30)) console.log(`${(share * 100).toFixed(3)}% ${name}`);
console.log(`${found.filter(f => f.share > SEEN).length} of ${found.length} views flicker.`);
