// node scripts/splashdown-wildlife.ts, or node scripts/splashdown-wildlife.ts bison parade details dens legends steeds
// sea gulls for only those pictures
// Draws every animal and legend on Splashdown's island at everything it does with games/splashdown/wildlife/page.ts, to
// look at after changing one. The pictures go in node_modules/.cache/splashdown, or a folder in it with to=animals.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cache, folder, onPage, shoot, type Look } from './browser.ts';

const args = process.argv.slice(2);
const out = folder(join(cache, args.find(a => a.startsWith('to='))?.slice('to='.length) ?? ''));
const only = args.filter(a => !a.includes('='));
const wanted = (...any: string[]) => !only.length || any.some(name => only.includes(name));

/** Animals to a picture. */
const TOGETHER = 3;
const SCENES = ['parade', 'dens', 'sea', 'steeds', 'gulls'] as const;
const LEGENDS = 6;
/** Those that have more to them close to. */
const DETAILED = [
  ['bison', 'bear', 'elk', 'deer', 'fox'],
  ['goose', 'pelican', 'macaw', 'seal', 'crab'],
] as const;

const look: Look = {
  name: 'splashdown-wildlife',
  files: ['games/splashdown/wildlife/page.ts'],
  ready: 'wildlife',
  size: [1500, 820],
  patience: 60_000,
};
await onPage(look, async page => {
  console.log('Boxes near, a way off and far:', JSON.stringify(await page.evaluate(() => window.wildlife!.counts())));
  console.log('and the legends:', JSON.stringify(await page.evaluate(() => window.wildlife!.weights())));
  const save = (name: string) => shoot(page.locator('canvas'), join(out, `wildlife-${name}.png`));

  const names = (await page.evaluate(() => window.wildlife!.names)).filter(name => wanted(name));
  for (let i = 0; i < names.length; i += TOGETHER) {
    const some = names.slice(i, i + TOGETHER);
    const path = join(out, `wildlife-${some.join('-')}.png`);
    const picture = await page.evaluate(names => window.wildlife!.board(names), some);
    writeFileSync(path, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(path);
  }
  for (const name of SCENES) {
    if (!wanted(name)) continue;
    await page.evaluate(name => window.wildlife![name](), name);
    await save(name);
  }
  if (wanted('steeds')) {
    await page.evaluate(() => window.wildlife!.steeds(false));
    await save('steeds-2');
  }
  // `legends` for all of them, or `legend0` to `legend5` for one at everything it does.
  if (wanted('legends')) {
    await page.evaluate(() => window.wildlife!.legends());
    await save('legends');
  }
  for (let i = 0; i < LEGENDS; i++) {
    if (!wanted(`legend${i}`, 'legends')) continue;
    await page.evaluate(i => window.wildlife!.legend(i), i);
    await save(`legend${i}`);
  }
  if (!wanted('details')) return;
  for (const [i, names] of DETAILED.entries()) {
    await page.evaluate(names => window.wildlife!.details([...names]), names);
    await save(`details-${i + 1}`);
  }
});
