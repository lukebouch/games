// Whether there is room on the island for a rod, a camp or a pool, and which water is which. The script that writes
// stands.ts asks this, and so do the server and browsers as a match starts, so that nothing stands in the way of what
// has been built there since.
import { fits } from '../fight/guns.ts';
import { EYE } from '../fight/numbers.ts';
import { cast, groundAt, sees, waterAt, type World } from '../../../engine/world.ts';
import { chartOf } from '../chart.ts';

/**
 * What fish there are goes by which of these it is: off the beaches and piers, out where it is deep, among Stilt Town's
 * posts, up at Mirror Lake, down the rivers, in the mill pond, and in the hot pools.
 */
export type Water = 'sea' | 'deep' | 'marsh' | 'lake' | 'river' | 'pond' | 'hot';
/** Where the float would lie, how deep it is there, and which water that is. */
export type Float = { x: number; y: number; z: number; deep: number; water: Water };
type Cast = { x: number; y: number; z: number; yaw: number; out: number };

const near = (w: World, name: string, x: number, z: number, more = 0) =>
  chartOf(w).places.some(p => (p.like ?? p.name) === name && Math.hypot(x - p.x, z - p.z) < p.r + more);
/** The sea off these is deep. */
const OUTER = ['Lighthouse Point', 'Sea Fort', 'Smugglers’ Cove', 'Lost Temple'];
function waterOf(w: World, x: number, y: number, z: number): Water {
  const q = w.water.find(q => q.y === y && x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1);
  if (near(w, 'Geyser Basin', x, z)) return 'hot';
  if (q?.flow) return 'river';
  if (y > 0) return y > 6 ? 'lake' : 'pond';
  if (near(w, 'Stilt Town', x, z, 8)) return 'marsh';
  return OUTER.some(name => near(w, name, x, z, 24)) ? 'deep' : 'sea';
}
/** Where the float lands, also the centre of the hole cut for it when the lake freezes. */
export function castTo({ x, z, yaw, out }: Omit<Cast, 'y'>) {
  return { x: x - Math.sin(yaw) * out, z: z - Math.cos(yaw) * out };
}
/** Where a float thrown `out` metres the way they face comes to lie, or null if there is no water to speak of there. */
export function floats(w: World, c: Cast): Float | null {
  const { y } = c;
  const { x: fx, z: fz } = castTo(c);
  const bed = groundAt(w, fx, fz);
  const top = waterAt(w, fx, bed + 0.02, fz);
  if (top === undefined || top - bed < 0.3 || y - top < 0.15 || y - top > 4.5) return null;
  // All round it too, so that a big one has room.
  for (const [i, j] of [
    [0.9, 0],
    [-0.9, 0],
    [0, 0.9],
    [0, -0.9],
  ]) {
    if (waterAt(w, fx + i, groundAt(w, fx + i, fz + j) + 0.02, fz + j) !== top) return null;
  }
  return { x: fx, y: top, z: fz, deep: top - bed, water: waterOf(w, fx, top, fz) };
}
/** How high the water under a float stands now, which a wave changes, or undefined while there is none. */
export const afloat = (w: World, f: Float) => waterAt(w, f.x, f.y - f.deep + 0.02, f.z);
/**
 * Whether they can stand there and throw it that far, right at the edge and with nothing in its way, over their head or
 * on the water.
 */
export function castable(w: World, c: Cast): boolean {
  const f = floats(w, c);
  const { x, y, z, yaw } = c;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  if (!f || !fits(w, x, y + 0.05, z)) return false;
  const floor = cast(w, x, y + 0.4, z, 0, -1, 0, 1);
  if (!floor || Math.abs(floor.y - y) > 0.12) return false;
  const edge = cast(w, x - sin * 2.2, y + 0.4, z - cos * 2.2, 0, -1, 0, 1);
  if (edge && edge.y > y - 0.3 && edge.y > f.y) return false;
  return (
    sees(w, x, y + 1.7, z, f.x, f.y + 0.1, f.z) &&
    sees(w, x, y + 1.7, z, x - sin * 2, y + 3.4, z - cos * 2) &&
    sees(w, x - sin * 2, y + 3.4, z - cos * 2, f.x, f.y + 0.1, f.z) &&
    !cast(w, f.x, f.y + 3, f.z, 0, -1, 0, 3 + f.deep - 0.1)
  );
}
/** Whether it is all but level for `r` metres round, with room to stand. */
export function level(w: World, { x, y, z }: { x: number; y: number; z: number }, r: number): boolean {
  if (!fits(w, x, y + 0.05, z)) return false;
  for (const k of [0, r * 0.55, r]) {
    for (let i = 0; i < (k ? 8 : 1); i++) {
      const a = (i * Math.PI) / 4;
      const px = x + Math.cos(a) * k;
      const pz = z + Math.sin(a) * k;
      const floor = cast(w, px, y + 1.9, pz, 0, -1, 0, 2.6);
      if (!floor || Math.abs(floor.y - y) > 0.07 || waterAt(w, px, y + 0.05, pz) !== undefined) return false;
    }
  }
  return true;
}
/**
 * How far to one side of whoever fishes the camera can turn, and how far down it can tilt, in radians, from the best.
 */
const ASIDE = [0.25, -0.25, 0.4, -0.4, 0.15, -0.15];
const TILTED = [-0.12, -0.28, -0.42, -0.56, -0.7, -0.85];
/**
 * From behind them, `up` over their eyes and `back` metres off, the least turn and tilt that shows the float past
 * whatever rail or edge they stand at, or null if none does.
 */
export function watching(
  w: World,
  s: { x: number; y: number; z: number; yaw: number; float?: Float },
  { up, back }: { up: number; back: number },
): readonly [turn: number, tilt: number] | null {
  const f = s.float;
  const y = s.y + EYE + up;
  if (!f) return null;
  for (const tilt of TILTED) {
    for (const turn of ASIDE) {
      const a = s.yaw + turn;
      const flat = Math.cos(tilt) * back;
      const x = s.x + Math.sin(a) * flat;
      const h = y - Math.sin(tilt) * back;
      const z = s.z + Math.cos(a) * flat;
      if (sees(w, s.x, y, s.z, x, h, z) && sees(w, x, h, z, f.x, f.y + 0.15, f.z)) return [turn, tilt];
    }
  }
  return null;
}
/** How far in front of whoever looks through it a viewfinder's post stands. */
export const POST = 0.62;
/** Whether there is floor for a viewfinder and for whoever looks through it, though it may be right at an edge. */
export function lookout(w: World, p: { x: number; y: number; z: number; yaw: number }): boolean {
  return (
    level(w, p, 0.3) && level(w, { x: p.x - Math.sin(p.yaw) * POST, y: p.y, z: p.z - Math.cos(p.yaw) * POST }, 0.3)
  );
}
