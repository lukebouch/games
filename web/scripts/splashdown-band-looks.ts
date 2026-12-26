// node scripts/splashdown-band-looks.ts              pictures of every instrument about Splashdown's island (band/), as
// it was left and as it is played, and of every way there is to sit
// node scripts/splashdown-band-looks.ts guitar swing  only of these, from the front, the side and behind
// The pictures go in node_modules/.cache/splashdown, or OUT. The page is games/splashdown/band/page.ts.
import { join } from 'node:path';
import { cache, folder, onPage, shoot, tally, type Look } from './browser.ts';

const out = folder(process.env.OUT ?? cache);
const only = process.argv.slice(2);

const look: Look = {
  name: 'splashdown-band',
  title: 'The band',
  files: ['games/splashdown/band/page.ts'],
  ready: 'band',
  size: [1760, 1180],
  patience: 30_000,
  strict: true,
};
await onPage(look, async page => {
  const { kinds, poses } = await page.evaluate(() => ({ kinds: window.band!.kinds, poses: window.band!.poses }));
  const save = async (name: string, what: string[], across: number, how: object) => {
    const boxes = await page.evaluate(([what, across, how]) => window.band!.sheet(what, across, how), [
      what,
      across,
      how,
    ] as const);
    await shoot(page, join(out, `band-${name}.png`), tally(boxes));
  };
  if (only.length) {
    for (const [name, turn] of Object.entries({ front: 0.35, side: -1.4, back: 2.7 }))
      await save(name, only, 4, { turn, near: 3.6 });
    return;
  }
  await save('play', kinds.slice(0, 5), 4, {});
  await save('play2', kinds.slice(5), 4, {});
  await save('sit', poses.slice(0, 5), 4, {});
  await save('sit2', poses.slice(5), 4, {});
  await save('far', kinds, 8, { far: true, near: 9, ways: 2 });
});
