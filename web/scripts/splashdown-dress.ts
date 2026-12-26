// node scripts/splashdown-dress.ts <folder> <state>[+state…] [name=x,y,z,lookX,lookY,lookZ[,fov[,day[,seconds since it
// was hit]]]…]
// Draws places on Splashdown's island in a state they may be found in (games/splashdown/dress/places.ts), as the game
// draws them, to look at after changing one: from round about, far off and the air, or wherever is asked. A height of
// -99 is a pair of eyes over the ground there.
// DAY is which of skies/days.ts DAYS it is, 3 if left out, NEAR leaves out what is further off than that many metres,
// which is quicker, and SIZE is how big the pictures are.
import { join } from 'node:path';
import { named as statesNamed, statesOf } from '../games/splashdown/dress/deal.ts';
import { folder, named, onPage, shoot, sizeOf } from './browser.ts';

const [dir, which = '', ...asked] = process.argv.slice(2);
const ids = which.split('+');
const state = statesOf(statesNamed(ids))[0];
if (!dir || !state)
  throw new Error('Say which folder to draw into, and which state: node scripts/splashdown-dress.ts <folder> <state>');

const [x, y, z] = state.at;
const { r } = state;
/** Where from, what at and how wide, as they are asked for. */
const VIEWS = {
  south: [x + r * 0.4, y + 4, z + r * 1.15, x, y + 2, z, 62],
  north: [x - r * 0.7, y + 7, z - r * 1.1, x, y + 1, z, 62],
  air: [x + r * 0.6, y + r * 2.4, z + r * 1.6, x, y, z, 44],
  far: [x - 90, y + 22, z + 80, x, y + 3, z, 40],
};
const shots = asked.length
  ? asked.map(named)
  : Object.entries(VIEWS).map(([name, numbers]) => ({ name, numbers: numbers as number[] | undefined }));
const out = folder(dir);

const look = {
  name: 'splashdown-dress',
  files: ['games/splashdown/dress/page.ts'],
  ready: 'drawDress',
  size: sizeOf(process.env.SIZE ?? '1100x700'),
};
await onPage(look, async page => {
  let said = '';
  for (const { name, numbers = [] } of shots) {
    const [, , , , , , fov, day = Number(process.env.DAY ?? 3), since = 1e9] = numbers;
    const view = {
      ids,
      day,
      from: numbers.slice(0, 3),
      to: numbers.slice(3, 6),
      fov: fov || 62,
      t: 2,
      since,
      near: Number(process.env.NEAR ?? 0) || undefined,
    };
    const told = await page.evaluate<string>(`window.drawDress(${JSON.stringify(view)})`);
    if (told !== said) console.log(told);
    said = told;
    await shoot(page, join(out, `${ids[0]}-${name}.png`));
  }
});
