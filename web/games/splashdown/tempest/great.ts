// So that there is never more than one great event of nature at once, of any kind: whichever is on has the island, and
// the rest wait or stay away. The server's.
// And what there is to run from now, for whatever on the island would: the animals know before anybody.
import type { World } from '../../../engine/world.ts';

/** Which has it, or is about to. */
const has = new WeakMap<World, object>();
/** Takes the island for `by`, unless something else has it already. Whether it did. */
export function claim(w: World, by: object): boolean {
  const had = has.get(w);
  if (had && had !== by) return false;
  has.set(w, by);
  return true;
}
export function release(w: World, by: object) {
  if (has.get(w) === by) has.delete(w);
}
/** Whether something other than `by` has it. */
export const taken = (w: World, by: object) => {
  const had = has.get(w);
  return !!had && had !== by;
};

/** A match with a twister in it has that first, in the great wave's place. */
const first = new WeakSet<World>();
export const comesFirst = (w: World) => {
  first.add(w);
};
export const isFirst = (w: World) => first.has(w);

/**
 * Somewhere to keep well away from, and how far, in metres. Where what is there goes only one way, `until` says how
 * many seconds it will be before it gets to a spot, or Infinity.
 */
export type Dread = { x: number; z: number; r: number; until?: (x: number, z: number) => number };
const dreads = new WeakMap<World, Dread>();
export function dread(w: World, d: Dread | null) {
  if (d) dreads.set(w, d);
  else dreads.delete(w);
}
export const dreadOf = (w: World): Dread | undefined => dreads.get(w);
/** The island as it is with nobody visiting, which is the same for the server and for every browser. */
export const bareOf = (w: World): World => (w.under ? bareOf(w.under) : w);
