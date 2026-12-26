// What the train does to whatever is too big to be brushed aside: carts and the like, and the animals people ride. It
// never runs through them, and it never stops for them either.
// The server and browsers both run it for whoever is in the saddle.
import type { World } from '../../../engine/world.ts';
import { meet } from '../fleet/solid.ts';
import { STEP, room } from '../steeds/ground.ts';
import { SPEC } from '../steeds/kinds.ts';
import type { Steed } from '../steeds/move.ts';
import { CARS, ROOF, SIDE, into, headOf, trainAt, type Frame, type Spot } from './cars.ts';
import { railsOf } from './rails.ts';

type Thing = { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; turn: number };
/** Half its width and its length, and from where to where it is, up from its own middle. */
type Size = { wide: number; long: number; low: number; high: number };
/** Whether something could stand there. */
type Fits = (x: number, z: number) => boolean;
/** No car is any further than this from the middle one, with whatever it runs into, in metres. */
const LONG = 32;
/** How far to the side something that is hit head on is put, the first that will do, and then without `deep`. */
const THROWN = [0.22, 0.4];
const NUDGED = [0.5, 0.3];
const by: Spot = { x: 0, y: 0, z: 0 };
/** The way out of the car, on the level. */
const out = { x: 0, z: 0 };

/** Something that the train has run into, thrown off the line or nudged out of its side, or null. */
export function shunted<T extends Thing>(w: World, tick: number, thing: T, size: Size, fits: Fits): T | null {
  const plan = railsOf(w)?.plan;
  if (!plan) return null;
  const { cars } = trainAt(plan, tick);
  const middle = cars[3];
  if ((thing.x - middle.x) ** 2 + (thing.z - middle.z) ** 2 > LONG * LONG) return null;
  for (let c = 0; c < CARS.length; c++) {
    const f = cars[c];
    const deep = depthIn(f, c, thing, size);
    if (!deep) continue;
    into(f, thing.x, thing.y, thing.z, by);
    const headOn = c === 0 && by.z < -CARS[0].half && f.v > 0.6;
    const backedInto = c === CARS.length - 1 && by.z > CARS[c].half && f.v < -0.6;
    return headOn || backedInto ? thrown(f, thing, deep, fits) : nudged(f, thing, deep, fits);
  }
  return null;
}
/** How far it is into a car, along `out`, if at all. */
function depthIn(f: Frame, c: number, { x, y, z, yaw }: Thing, { wide, long, low, high }: Size) {
  if (y + low > f.y + ROOF || y + high < f.y + 0.35) return 0;
  const fore = c ? 0 : 0.45;
  const half = CARS[c].half + (c ? 0.3 : 0.45);
  return meet(x, z, yaw, wide, long, f.x + f.fx * fore, f.z + f.fz * fore, headOf(f), SIDE + 0.1, half, out);
}
/**
 * Along its side they only lose what takes them into it, so that anyone can ride or drive beside it. Something that
 * heavy is only nudged by a train that stands.
 */
function nudged<T extends Thing>(f: Frame, thing: T, deep: number, fits: Fits): T {
  let { x, z } = thing;
  for (const far of [deep + 0.03, deep + 0.4]) {
    const toX = thing.x + out.x * far;
    const toZ = thing.z + out.z * far;
    if (!fits(toX, toZ)) continue;
    x = toX;
    z = toZ;
    break;
  }
  const add = Math.max(0, (f.v ? 1.6 : 0) - thing.vx * out.x - thing.vz * out.z);
  return { ...thing, x, z, vx: thing.vx + out.x * add, vz: thing.vz + out.z * add };
}
/** Off to the side it is more on already, and on ahead a little. */
function thrown<T extends Thing>(f: Frame, thing: T, deep: number, fits: Fits): T {
  const side = by.x < 0 ? -1 : 1;
  const toX = -f.fz * side;
  const toZ = f.fx * side;
  const hard = Math.abs(f.v);
  const at = [
    ...THROWN.map(far => [thing.x + toX * far + out.x * deep, thing.z + toZ * far + out.z * deep]),
    ...NUDGED.map(far => [thing.x + toX * far, thing.z + toZ * far]),
  ].find(([x, z]) => fits(x, z));
  return {
    ...thing,
    x: at ? at[0] : thing.x,
    z: at ? at[1] : thing.z,
    vx: f.fx * f.v * 0.9 + toX * (3.4 + hard * 0.35),
    vz: f.fz * f.v * 0.9 + toZ * (3.4 + hard * 0.35),
    vy: 1.5 + hard * 0.12,
    turn: side * (by.z < 0 ? 1 : -1) * (1.4 + hard * 0.18),
  };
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
