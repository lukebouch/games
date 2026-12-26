// node scripts/splashdown-folk.ts, or node scripts/splashdown-folk.ts parade far 6.0 close-6.0 for only those pictures
// Draws the people who live on Splashdown's island, each at everything they do, with games/splashdown/folk/page.ts, to
// look at after changing one. The pictures go in node_modules/.cache/splashdown, or OUT.
import { join } from 'node:path';
import { cache, folder, onPage, shoot, type Look } from './browser.ts';

const out = folder(process.env.OUT ?? cache);
const only = process.argv.slice(2);
const named = (name: string) => only.includes(name);
const wanted = (name: string) => !only.length || named(name);

const look: Look = {
  name: 'splashdown-folk',
  files: ['games/splashdown/folk/page.ts'],
  ready: 'folk',
  size: [1500, 820],
  patience: 60_000,
};
await onPage(look, async page => {
  console.log(`Boxes near, a way off and far:\n${(await page.evaluate(() => window.folk!.counts())).join('\n')}`);
  /** Has the page draw something, if anybody wants it, and saves that. */
  const save = async (name: string, draw: () => Promise<unknown>, is = wanted) => {
    if (!is(name)) return;
    await draw();
    await shoot(page.locator('canvas'), join(out, `folk-${name}.png`));
  };
  await save('parade', () => page.evaluate(() => window.folk!.parade()));
  await save('far', () => page.evaluate(() => window.folk!.parade(60, 2)));
  await save('off', () => page.evaluate(() => window.folk!.parade(34, 1)));
  await save('ways', () => page.evaluate(() => window.folk!.ways()));
  // Each person, by the number of their home and theirs in it.
  for (const who of await page.evaluate(() => window.folk!.who)) {
    const [home, n] = who.split('.').map(Number);
    await save(who, () => page.evaluate(([home, n]) => window.folk!.sheet(home, n), [home, n]));
    if (!n) {
      await save(`home-${home}`, () => page.evaluate(home => window.folk!.home(home), home));
      // These only when somebody asks.
      await save(`night-${home}`, () => page.evaluate(home => window.folk!.home(home, undefined, true), home), named);
      await save(`bed-${home}`, () => page.evaluate(home => window.folk!.lying(home), home), named);
    }
    await save(`close-${who}`, () => page.evaluate(([home, n]) => window.folk!.close(home, n), [home, n]));
  }
});
