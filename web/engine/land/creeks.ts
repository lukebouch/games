// A creek that leaves the map runs on to the horizon, where the land lies low enough.
import type { Feature } from '../surroundings.ts';
import type { World } from '../world.ts';
import type { Point } from './features.ts';

/** How far out from the fence the river goes on, and how far to the side it wanders. */
const WANDERS: [out: number, aside: number][] = [
  [0, 0],
  [12, 1],
  [40, 12],
  [85, -14],
  [140, 16],
  [220, -20],
  [330, 24],
  [520, -30],
  [900, 0],
];
/** From this many points on it is a wider river. */
const WIDENS = 3;
/** Water lower than this lies too deep for a creek to run out to. */
const LOWEST = -1;

export function creeksOut(w: World, water: number): Feature[] {
  if (water < LOWEST) return [];
  const out: Feature[] = [];
  for (const side of [-1, 1]) {
    for (const across of [false, true]) {
      const cells = across ? w.w : w.d;
      const edge = (across ? w.d : w.w) / 2;
      for (let i = 0, from = -1; i <= cells; i++) {
        const wet = i < cells && leaves(w, side, across, i);
        if (wet && from < 0) from = i;
        if (wet || from < 0) continue;
        const middle = (from + i) / 2 - cells / 2;
        const course = WANDERS.map(([on, aside]): Point => {
          const u = middle + aside * side;
          const v = side * (edge + on);
          return across ? [u, v] : [v, u];
        });
        out.push({ kind: 'river', course, w: i - from }, { kind: 'river', course: course.slice(WIDENS), w: 18 });
        from = -1;
      }
    }
  }
  return out;
}
/** Whether there is water in the `i`th cell along a side of the map. */
function leaves(w: World, side: number, across: boolean, i: number) {
  const row = across ? w.d - 1 : i;
  const column = across ? i : w.w - 1;
  const cell = side > 0 ? row * w.w + column : across ? i : i * w.w;
  if (w.terrain.h[cell] >= -0.05) return false;
  const u = i - (across ? w.w : w.d) / 2 + 0.5;
  const v = side * ((across ? w.d : w.w) / 2 - 0.5);
  const [x, z] = across ? [u, v] : [v, u];
  return w.water.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
}
