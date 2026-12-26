// node scripts/splashdown-forage.ts                 pictures of everything that grows wild in Splashdown: unripe, ripe
// and picked, from near and far, by day and by night, and in each season
// node scripts/splashdown-forage.ts pepper clock    only of these, close up
// The pictures go in node_modules/.cache/splashdown, or OUT. The page is games/splashdown/forage/page.ts.
import { join } from 'node:path';
import { cache, folder, onPage, shoot, tally, type Look } from './browser.ts';

const out = folder(process.env.OUT ?? cache);
const only = process.argv.slice(2);
/** The seasons, as the page numbers them. */
const SPRING = 0;
const SUMMER = 1;
const AUTUMN = 2;
const WINTER = 3;

const look: Look = {
  name: 'splashdown-forage',
  title: 'What grows wild',
  files: ['games/splashdown/forage/page.ts'],
  ready: 'forage',
  size: [1760, 1180],
  patience: 30_000,
  strict: true,
};
await onPage(look, async page => {
  const names = await page.evaluate(() => window.forage!.names);
  const kinds = (only.length ? only : names).map(name => names.indexOf(name)).filter(n => n >= 0);
  type How = { far?: boolean; close?: boolean; night?: boolean };
  const save = async (name: string, across: number, season: number, how: How) => {
    const boxes = await page.evaluate(
      ([kinds, across, season, how]) => window.forage!.sheet(kinds, across, season, how),
      [kinds, across, season, how] as const,
    );
    await shoot(page, join(out, `forage-${name}.png`), tally(boxes));
  };
  await save('close', Math.min(4, Math.ceil(Math.sqrt(kinds.length))), SUMMER, { close: true });
  if (only.length) return;
  await save('patches', 4, SUMMER, {});
  await save('far', 4, SUMMER, { far: true });
  await save('night', 4, AUTUMN, { night: true, close: true });
  await save('spring', 4, SPRING, {});
  await save('winter', 4, WINTER, {});
});
