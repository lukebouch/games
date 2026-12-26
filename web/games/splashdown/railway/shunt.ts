// What the train does to whatever is too big to be brushed aside: carts and the like, and the animals people ride. It
// never runs through them, and it never stops for them either.
// The server and browsers both run it for whoever is in the saddle.
import type { World } from '../../../engine/world.ts';
import { meet } from '../fleet/solid.ts';
import { STEP, room } from '../steeds/ground.ts';
import { SPEC } from '../steeds/kinds.ts';
import type { Steed } from '../steeds/move.ts';
import { CARS, ROOF, SIDE, into, trainAt, type Spot } from './cars.ts';
import { headOf, railsOf } from './step.ts';

type Thing = { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; turn: number };
/** Half its width and its length, and from where to where it is, up from its own middle. */
type Size = { wide: number; long: number; low: number; high: number };
const a: Spot = { x: 0, y: 0, z: 0 };
const n = { x: 0, z: 0 };
let cachedPlan: unknown = null;
let cachedTick = -1;
let cachedTrain: ReturnType<typeof trainAt> | null = null;

/**
 * Something that the train has run into, thrown off the line or nudged out of its side, or null. `fits` is whether it
 * could stand there.
 */
export function shunted<T extends Thing>(
  w: World,
  tick: number,
  q: T,
  s: Size,
  fits: (x: number, z: number) => boolean,
): T | null {
  const all = railsOf(w);
  if (!all) return null;
  if (cachedPlan !== all.plan || cachedTick !== tick) {
    cachedPlan = all.plan;
    cachedTick = tick;
    cachedTrain = trainAt(all.plan, tick);
  }
  const t = cachedTrain!;
  const mid = t.cars[3];
  if ((q.x - mid.x) ** 2 + (q.z - mid.z) ** 2 > 32 * 32) return null;
  for (let c = 0; c < CARS.length; c++) {
    const f = t.cars[c];
    const fore = c ? 0 : 0.45;
    if (q.y + s.low > f.y + ROOF || q.y + s.high < f.y + 0.35) continue;
    const deep = meet(
      q.x,
      q.z,
      q.yaw,
      s.wide,
      s.long,
      f.x + f.fx * fore,
      f.z + f.fz * fore,
      headOf(f),
      SIDE + 0.1,
      CARS[c].half + (c ? 0.3 : 0.45),
      n,
    );
    if (!deep) continue;
    // Off to the side it is more on already, and on ahead a little if it was hit head on. Something that heavy is only
    // nudged by a train that stands.
    into(f, q.x, q.y, q.z, a);
    const way = a.x < 0 ? -1 : 1;
    const front =
      (c === 0 && a.z < -CARS[0].half && f.v > 0.6) || (c === CARS.length - 1 && a.z > CARS[c].half && f.v < -0.6);
    const rx = -f.fz * way;
    const rz = f.fx * way;
    // Along its side they only lose what takes them into it, so that anyone can ride or drive beside it.
    if (!front) {
      const at = [deep + 0.03, deep + 0.4].map(d => [q.x + n.x * d, q.z + n.z * d]).find(([x, z]) => fits(x, z)) ?? [
        q.x,
        q.z,
      ];
      const add = Math.max(0, (f.v ? 1.6 : 0) - q.vx * n.x - q.vz * n.z);
      return { ...q, x: at[0], z: at[1], vx: q.vx + n.x * add, vz: q.vz + n.z * add };
    }
    const hard = Math.abs(f.v);
    const at = [
      [0.22, deep],
      [0.4, deep],
      [0.5, 0],
      [0.3, 0],
    ]
      .map(([o, d]) => [q.x + rx * o + n.x * d, q.z + rz * o + n.z * d])
      .find(([x, z]) => fits(x, z)) ?? [q.x, q.z];
    return {
      ...q,
      x: at[0],
      z: at[1],
      vx: f.fx * f.v * 0.9 + rx * (3.4 + hard * 0.35),
      vz: f.fz * f.v * 0.9 + rz * (3.4 + hard * 0.35),
      vy: 1.5 + hard * 0.12,
      turn: way * (a.z < 0 ? 1 : -1) * (1.4 + hard * 0.18),
    };
  }
  return null;
}

const size: Size = { wide: 0, long: 0, low: 0, high: 0 };
/**
 * An animal, with `rider` metres over its saddle for whoever is on it: it is bundled off its feet and out of the way,
 * and they stay on.
 */
export function struck(w: World, q: Steed, tick: number | undefined, rider: number): Steed | null {
  if (tick === undefined) return null;
  const s = SPEC[q.kind];
  const tilt = Math.sin(q.pitch);
  size.wide = s.wide;
  size.long = s.long;
  size.high = s.high;
  const to = shunted(w, tick, q, size, (x, z) => room(w, q.kind, x, q.y, z, q.yaw, tilt, STEP, rider));
  if (!to) return null;
  // Its own legs would hold it where it stands, so it leaves the ground for a moment.
  if (to.vy !== q.vy) {
    to.vy = 4.2;
    to.up = 0.1;
    to.jam = 0;
  }
  return to;
}
