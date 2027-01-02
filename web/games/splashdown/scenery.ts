// The collision grid leaves out decoration and the openings under lintels. A seat or a hat stand still needs to
// keep clear of these. Index the island once, and only the additions again for each visiting show.
import type { Box, World } from '../../engine/world.ts';
import { finish } from '../../kit/steps.ts';

const patches = new WeakMap<object, Map<number, Box[]>>();
const PATCH = 8;
const patch = (i: number, k: number) => i * 4096 + k;
/** Boxes gone through between one step and the next, where all of an island's are. */
export const BOXES = 2048;
const patchesOf = (w: World) => patches.get(w.boxes) ?? finish(sceneryInSteps(w));
/** Indexes what is w's own, a little at a time. */
export function* sceneryInSteps(w: World): Generator<void, Map<number, Box[]>> {
  const had = patches.get(w.boxes);
  if (had) return had;
  const all = new Map<number, Box[]>();
  for (let n = w.under?.boxes.length ?? 0; n < w.boxes.length; n++) {
    if (n % BOXES === BOXES - 1) yield;
    const b = w.boxes[n];
    if (!b.deco && !(b.panel && b.y0 - b.panel.y0 >= 1.65)) continue;
    for (let i = Math.floor(b.x0 / PATCH); i * PATCH < b.x1; i++) {
      for (let k = Math.floor(b.z0 / PATCH); k * PATCH < b.z1; k++) {
        const there = all.get(patch(i, k));
        if (there) there.push(b);
        else all.set(patch(i, k), [b]);
      }
    }
  }
  patches.set(w.boxes, all);
  return all;
}

/** Whether any decoration or lintel in the surrounding patches meets the caller's test. */
export function sceneryNear(
  w: World,
  x: number,
  z: number,
  room: number,
  test: (b: Box, added: boolean) => boolean,
): boolean {
  const own = patchesOf(w.under ?? w);
  const extra = w.under && patchesOf(w);
  for (let i = Math.floor((x - room) / PATCH); i * PATCH < x + room; i++) {
    for (let k = Math.floor((z - room) / PATCH); k * PATCH < z + room; k++) {
      const id = patch(i, k);
      if (own.get(id)?.some(b => test(b, false)) || extra?.get(id)?.some(b => test(b, true))) return true;
    }
  }
  return false;
}
