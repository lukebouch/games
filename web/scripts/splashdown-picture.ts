// MAP=island|cinder|parrot node scripts/splashdown-picture.ts <outDir> [names...]
// Draws previews of Splashdown's island into a folder, as the game draws it: all of it, what a jumper sees, and each
// place close to.
// Name some to draw only those. A name with numbers is a view of its own: here=x,y,z,lookX,lookY,lookZ,fov,day (the
// last two may be left out). A height of -99 is a pair of eyes over the ground there
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { map, chosen } from './splashdown-map.ts';
import type { View } from '../games/splashdown/picture.ts';
import { PLACES } from '../games/splashdown/places.ts';
import { folder, named, onPage, shoot, sizeOf, type Look } from './browser.ts';
import { slug, viewOf } from './splashdown-views.ts';

const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-picture.ts <outDir>');

/** From the side nearer the middle of the island, with the sea behind it. */
function closeTo({ x, z, r }: (typeof PLACES)[number]): View {
  const out = Math.hypot(x, z);
  const [towardsX, towardsZ] = out < 60 ? [0.45, 0.9] : [-x / out, -z / out];
  const away = r * 1.45 + 18;
  return { from: [x + towardsX * away, r * 0.6 + 14, z + towardsZ * away], to: [x, 2, z] };
}
const places: typeof PLACES = !map
  ? PLACES
  : JSON.parse(readFileSync(new URL(`../games/splashdown/levels/${chosen.file}.json`, import.meta.url), 'utf8')).chart
      .places;
const VIEWS: Record<string, View> = {
  whole: { from: [0, 470, 455], to: [0, 0, 30], fov: 52 },
  top: { from: [0, 690, 1], to: [0, 0, 0], fov: 50 },
  'jump-west': { from: [250, 105, 60], to: [0, 0, -10], fov: 74 },
  'jump-south': { from: [-40, 105, -250], to: [20, 0, 0], fov: 74 },
  'jump-east': { from: [-240, 105, 120], to: [0, 0, 20], fov: 74 },
  'jump-north': { from: [60, 105, 260], to: [0, 0, 20], fov: 74 },
  ...Object.fromEntries(places.map(place => [slug(place.name), closeTo(place)])),
};
const asked = only.map(named);
for (const { name, numbers } of asked) {
  if (numbers) VIEWS[name] = viewOf(numbers, 60);
}
const wanted = asked.length ? asked.map(a => a.name) : Object.keys(VIEWS);
for (const name of wanted) {
  if (!VIEWS[name]) throw new Error(`There is no view called ${name}. There are: ${Object.keys(VIEWS).join(', ')}`);
}

const out = folder(dir);
const look: Look = {
  name: 'splashdown-picture',
  files: ['games/splashdown/picture.ts'],
  ready: 'drawView',
  size: sizeOf(process.env.SIZE ?? '1600x900'),
};
await onPage(look, async page => {
  for (const name of wanted) {
    await page.evaluate(`window.drawView(${JSON.stringify({ ...VIEWS[name], map })})`);
    await shoot(page.locator('canvas'), join(out, `${chosen.file}-${name}.png`));
  }
});
