// Where there is water, and how deep.
import type { Water, World } from '../world.ts';
import { near } from './bins.ts';
import { groundAt } from './grid.ts';

/** In water deeper than this over their feet, in metres, nobody stands: they swim. */
export const AFLOAT = 1.15;
/** How deep someone has to be to be hidden from above, and how far anyone sees under water, in metres. */
export const HIDDEN = 2.5;
export const MURK = 30;
/** Feet flat on the floor of a room of air are in it, not in the water under it. */
const SKIN = 0.02;
/** How far under the surface it is still wet where water isn't deep. */
const WADE = 1.5;

/** The water boxes that could be over a place. */
export const watersAt = (w: World, x: number, z: number): readonly Water[] => near(w, w.water, x, z);

/** Whether a point is in one of the rooms of air under deep water. */
export const airy = (w: World, x: number, y: number, z: number) =>
  !!w.airs?.some(a => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && y > a.y0 - SKIN && y < a.y1);

/** Half-open water strips leave no dry seams. Tunnels well below the bed stay dry. */
const wet = (w: World, q: Water, x: number, y: number, z: number) =>
  x >= q.x0 &&
  x < q.x1 &&
  z >= q.z0 &&
  z < q.z1 &&
  y <= q.y &&
  (q.deep ? !airy(w, x, y, z) : y > q.y - WADE) &&
  groundAt(w, x, z) < q.y;

/** How far under deep water a point is, or 0 if it isn't. It is next to nothing to ask above the sea at rest. */
export function sunk(w: World, x: number, y: number, z: number): number {
  const top = w.surge?.(x, z);
  if (top !== undefined) return top !== null && y < top && !airy(w, x, y, z) ? top - y : 0;
  if (w.deeps) {
    for (const q of watersAt(w, x, z)) {
      if (q.deep && y < q.y && wet(w, q, x, y, z)) return q.y - y;
    }
  }
  return 0;
}

/** Whether there is too much water between two eyes for either to see the other. */
export function murky(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (!w.deeps) return false;
  const a = sunk(w, ax, ay, az);
  const b = sunk(w, bx, by, bz);
  return a && b ? Math.hypot(bx - ax, by - ay, bz - az) > MURK : Math.max(a, b) > HIDDEN;
}

/** The visible surface at or above a hit. At the mouth of a mill race the upper surface hides the creek. */
export function waterAt(w: World, x: number, y: number, z: number): number | undefined {
  const sea = w.surge?.(x, z);
  let top = typeof sea === 'number' && y <= sea && !airy(w, x, y, z) ? sea : undefined;
  for (const q of watersAt(w, x, z)) {
    if ((sea === undefined || !q.deep) && wet(w, q, x, y, z) && (top === undefined || top < q.y)) top = q.y;
  }
  return top;
}
/** Test just in front of a vertical face. A hit on the underwater side of a quay can land exactly on its dry column. */
export const waterOnFace = (w: World, at: readonly number[], n: readonly number[]) =>
  waterAt(w, at[0] + n[0] * 0.001, at[1], at[2] + n[2] * 0.001);

/** How deep the water is at these feet. */
export function wadeDepth(w: World, x: number, y: number, z: number): number {
  for (const q of watersAt(w, x, z)) {
    if (y < q.y && wet(w, q, x, y, z)) return q.y - y;
  }
  return 0;
}
