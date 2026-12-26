// node scripts/splashdown-visitors.ts <folder> [visitor…] or visitor=x,y,z,lookX,lookY,lookZ[,fov[,seconds since it was
// painted]]
// Draws Splashdown's visitors on a level field, as the game draws them, to look at after changing one: from the front,
// a corner, the air, far off, and wherever is asked. SIZE is how big the pictures are.
import { join } from 'node:path';
import { VISITORS } from '../games/splashdown/visitors/visitors.ts';
import { folder, named, onPage, shoot, sizeOf } from './browser.ts';

const [dir, ...asked] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into: node scripts/splashdown-visitors.ts <folder>');
const out = folder(dir);

/** Where from, what at and how wide, as they are asked for. */
const VIEWS = {
  front: [3, 2.2, 21, 0, 3.6, 0, 74],
  corner: [-17, 9, 17, 0, 2.5, 0, 62],
  back: [15, 6, -18, 0, 2.5, 0, 66],
  air: [9, 40, 22, 0, 0, 0, 44],
  far: [-34, 9, 60, 0, 4, 0, 34],
};
type Shot = { id: string; view: string; at: number[] };
const shots = (asked.length ? asked : VISITORS.map(v => v.id)).flatMap((what): Shot[] => {
  const { name: id, numbers } = named(what);
  if (numbers) return [{ id, view: 'asked', at: numbers }];
  return Object.entries(VIEWS).map(([view, at]) => ({ id, view, at }));
});

const look = {
  name: 'splashdown-visitors',
  files: ['games/splashdown/visitors/page.ts'],
  ready: 'drawVisitor',
  size: sizeOf(process.env.SIZE ?? '1100x700'),
};
await onPage(look, async page => {
  /** How many pictures there are so far of each, for one may be asked for again from elsewhere. */
  const taken = new Map<string, number>();
  for (const { id, view, at } of shots) {
    const n = (taken.get(id + view) ?? 0) + 1;
    taken.set(id + view, n);
    const [, , , , , , fov, since = 1e9] = at;
    const drawn = [id, at.slice(0, 3), at.slice(3, 6), fov || 70, 2, since].map(a => JSON.stringify(a));
    const told = await page.evaluate(`window.drawVisitor(${drawn.join(', ')})`);
    if (n === 1 && (view === 'front' || view === 'asked')) console.log(told);
    await shoot(page, join(out, `${id}-${view}${view === 'asked' ? n : ''}.png`));
  }
});
