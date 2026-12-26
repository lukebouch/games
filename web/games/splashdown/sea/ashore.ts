// Which way a robot in deep water swims to get out of it soonest: onto a beach, up onto a dock or a rock, or to a
// ladder. It goes by what shoreline.ts works out.
import { HALF } from '../../../engine/numbers.ts';
import { AFLOAT, type World } from '../../../engine/world.ts';
import { guideOf, type Guide } from '../../../engine/nav.ts';
import { AROUND, cellOf, chart, middleOf, type Ashore } from './shoreline.ts';

/**
 * By the land they are for, as each match has a world of its own, and nothing that comes and goes from one to the next
 * stands in the sea.
 */
const made = new WeakMap<World['terrain'], Ashore>();
/** Only onto places that robots can go on from, by `guide`. */
export function ashoreOf(w: World, guide: Guide): Ashore {
  const had = made.get(w.terrain);
  if (had) return had;
  const a = chart(w, guide);
  made.set(w.terrain, a);
  return a;
}
/**
 * The same, if it has been worked out or now can be, and otherwise null. Goes by the guide to the map as it always is,
 * as the one with a match's own things on it takes a while to make. `spare` is for if that one has been let go.
 */
export function ashoreIn(w: World, spare: Guide | null = null): Ashore | null {
  const had = made.get(w.terrain);
  if (had) return had;
  const guide = guideOf(w.under ?? w, 0) ?? spare;
  return guide && ashoreOf(w, guide);
}
/** Whether there is a dock or the like over all of that metre, with a way out from beneath it. */
export const covered = (w: World, { low }: Ashore, x: number, z: number) => low[cellOf(w, x, z)] >= 0;
/** Whether that metre is shallows that nobody can walk out of. */
export function stranded(w: World, { shoal, next }: Ashore, x: number, z: number): boolean {
  const c = cellOf(w, x, z);
  const is = (c: number) => c >= 0 && !!shoal[c] && next[c] >= 0;
  // Right at the edge of a ledge their middle is out over deeper water, though they stand on what is under their heels.
  return (
    is(c) ||
    (c >= 0 &&
      w.terrain.h[c] < (w.deeps?.[0]?.y ?? -Infinity) - AFLOAT &&
      [-HALF, HALF].some(i => [-HALF, HALF].some(k => is(cellOf(w, x + i, z + k)))))
  );
}
/** How far ahead they look, in metres, so that they don't turn at every one. */
const AHEAD = 4;
/**
 * Where to make for from there, or null if nothing near leads out. `there` is that it is what they get out onto.
 * `beneath` is that there is a dock over them.
 */
export function towards(
  w: World,
  { next, low, out }: Ashore,
  x: number,
  z: number,
  beneath = false,
): { x: number; z: number; there: boolean } | null {
  const from = cellOf(w, x, z);
  if (from < 0) return null;
  /** That metre, or if it leads nowhere the nearest of those round it that does. */
  const near = (to: Int32Array) => {
    if (to[from] >= 0) return from;
    const by = AROUND.flatMap(([i, k]) => [1, 2, 3].map(f => cellOf(w, x + i * f, z + k * f)));
    return by.find(e => e >= 0 && to[e] >= 0) ?? -1;
  };
  if (beneath) {
    let c = near(low);
    if (c >= 0) {
      for (let i = 0; i < 2 && low[c] >= 0; i++) c = low[c];
      return { ...middleOf(w, c), there: false };
    }
  }
  let c = near(next);
  if (c < 0) return null;
  for (let i = 0; i < AHEAD && next[c] !== c; i++) c = next[c];
  const o = next[c] === c ? out.get(c) : undefined;
  return o ? { x: o[0], z: o[1], there: true } : { ...middleOf(w, c), there: false };
}
