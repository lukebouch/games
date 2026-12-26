// node scripts/splashdown-balloons.ts, or node scripts/splashdown-balloons.ts front holes for only those pictures
// Draws Splashdown's hot-air balloons with games/splashdown/balloons/page.ts, to look at after changing one. The
// pictures go in node_modules/.cache/splashdown, or OUT.
import { join } from 'node:path';
import { cache, folder, onPage, shoot } from './browser.ts';

const out = folder(process.env.OUT ?? cache);
const only = process.argv.slice(2);

const look = {
  name: 'splashdown-balloons',
  files: ['games/splashdown/balloons/page.ts'],
  ready: 'balloons',
  size: [1600, 820] as [number, number],
  patience: 60_000,
};
await onPage(look, async page => {
  /** `count` of them in a row, from the one numbered `from`. */
  const save = async (name: string, from: number, count: number, how: object = {}) => {
    if (only.length && !only.includes(name.split('-')[0])) return;
    const triangles = await page.evaluate(([from, count, how]) => window.balloons!.show(from, count, how), [
      from,
      count,
      how,
    ] as const);
    await shoot(page.locator('canvas'), join(out, `balloons-${name}.png`), triangles.join(' '));
  };
  for (let i = 0; i < 16; i += 4) {
    await save(`front-${i / 4 + 1}`, i, 4);
    await save(`back-${i / 4 + 1}`, i, 4, { yaw: 2.7 });
  }
  await save('holes', 0, 3, { holes: 7, lit: 1 });
  await save('far', 4, 8, { far: true, eye: [0, 10, -90], gap: 14 });
  await save('basket', 1, 3, { eye: [0, 3.4, -8], to: [0, 1.6, 0], gap: 4.4, lit: 1 });
  await save('inside', 1, 1, { eye: [0.3, 2.2, 0.5], to: [0, 9, -1], fov: 80, holes: 3, lit: 0.4 });
});
