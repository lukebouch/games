// node scripts/splashdown-pals.ts, or node scripts/splashdown-pals.ts dog acts-fox gaits parade scenes for only those
// pictures
// Draws the small animals that go along with people, in every coat and at everything they do, and the scenes they wait
// in, with games/splashdown/pals/page.ts, to look at after changing one. The pictures go in
// node_modules/.cache/splashdown, or a folder in it with to=animals.
import { join } from 'node:path';
import { cache, folder, onPage, shoot, type Look } from './browser.ts';

const args = process.argv.slice(2);
const out = folder(join(cache, args.find(a => a.startsWith('to='))?.slice('to='.length) ?? ''));
const only = args.filter(a => !a.includes('='));
const wanted = (...any: string[]) => !only.length || any.some(name => only.includes(name));

const PALS = ['dog', 'duck', 'parrot', 'fox', 'raccoon', 'piglet', 'kid', 'crab'];
/** Who shows how they walk, a four-legged one and one with a gait of its own. */
const WALKERS = ['dog', 'kid'];
/** How fast it goes, how fast it turns and how steep it is. The last goes up a flight of steps. */
const GAITS = {
  walk: [1.4, 0, 0],
  trot: [3.4, 0, 0],
  run: [8, 0, 0],
  turn: [1.6, 3.2, 0],
  steps: [1.6, 0, 0.2],
};
const FACES = [0, 3];
/** The scenes they wait in, by number, as they go in a picture. */
const SCENES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7],
];

const look: Look = {
  name: 'splashdown-pals',
  files: ['games/splashdown/pals/page.ts'],
  ready: 'pals',
  size: [1500, 820],
  patience: 60_000,
};
await onPage(look, async page => {
  console.log('Boxes near, a way off and far:', (await page.evaluate(() => window.pals!.counts())).join(', '));
  const save = (name: string) => shoot(page.locator('canvas'), join(out, `pals-${name}.png`));
  for (const [i, name] of PALS.entries()) {
    if (wanted(name, 'coats')) {
      await page.evaluate(i => window.pals!.coats(i), i);
      await save(name);
    }
    if (wanted(`acts-${name}`, 'acts')) {
      await page.evaluate(i => window.pals!.acts(i), i);
      await save(`acts-${name}`);
    }
  }
  for (const name of WALKERS) {
    for (const [gait, [speed, turns, up]] of Object.entries(GAITS)) {
      if (!wanted('gaits', `${gait}-${name}`)) continue;
      const how = [PALS.indexOf(name), speed, turns, up];
      await page.evaluate(([kind, speed, turns, up]) => window.pals!.gaits(kind, speed, turns, up), how);
      await save(`${gait}-${name}`);
    }
  }
  if (wanted('parade')) {
    await page.evaluate(() => window.pals!.parade());
    await save('parade');
  }
  for (const i of wanted('faces') ? FACES : []) {
    await page.evaluate(i => window.pals!.faces(i), i);
    await save(`faces-${i}`);
  }
  for (const [i, which] of wanted('scenes') ? SCENES.entries() : []) {
    for (const done of [0, 1]) {
      await page.evaluate(([which, done]) => window.pals!.scenes(which, done), [which, done] as const);
      await save(`scenes-${i}${done ? '-after' : ''}`);
    }
  }
});
