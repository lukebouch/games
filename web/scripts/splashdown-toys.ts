// node scripts/splashdown-toys.ts open                  a page with every toy in Splashdown on it, working: click to
// splat them
// node scripts/splashdown-toys.ts                       pictures of all of them, at rest and as they go off
// node scripts/splashdown-toys.ts gnome:3 'old telly'   only of these, `gnome:3` after three splats already
// The pictures go in node_modules/.cache/splashdown, or OUT. AGES is how long after a splat each is drawn, in seconds,
// -1 being before it. The page is games/splashdown/toys/page.ts.
import { join } from 'node:path';
import { cache, folder, load, onPage, serveBare, shoot, type Look } from './browser.ts';

const only = process.argv.slice(2);
const look: Look = {
  name: 'splashdown-toys',
  title: 'Splashdown toys',
  files: ['games/splashdown/toys/page.ts'],
  ready: 'toys',
  size: [1600, 1100],
  patience: 30_000,
  strict: true,
};
/** Rows of toys in a picture. */
const ROWS = 6;

async function takePictures() {
  const out = folder(process.env.OUT ?? cache);
  const ages = (process.env.AGES ?? '-1,0.25,0.9,2.5').split(',').map(Number);
  await onPage(look, async (page, url) => {
    const save = (name: string) => shoot(page, join(out, `toys-${name}.png`));
    console.log('Boxes:', await page.evaluate(() => window.toys!.counts()));
    const all = only.length ? only : await page.evaluate(() => window.toys!.names);
    if (!only.length) {
      await load(page, url, look);
      await page.evaluate(() => window.toys!.whole());
      await save('all');
    }
    for (let i = 0; i < all.length; i += ROWS) {
      const rows = all.slice(i, i + ROWS).map(toy => {
        const [name, hits = 0] = toy.split(':');
        return { name, hits: Number(hits) };
      });
      // A sheet can only be laid out on a page nothing has been on yet.
      await load(page, url, look);
      await page.evaluate(([rows, ages]) => window.toys!.sheet(rows, ages, 2), [rows, ages] as const);
      await save(String(i / ROWS + 1));
    }
  });
}

if (only[0] === 'open') console.log((await serveBare(look)).url);
else await takePictures();
