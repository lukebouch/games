// Getting on the train, walking about in it while it goes, getting off, and getting out of its way, a tick at a time.
// The server and browsers both run it.
import type { Body } from '../fight/guns.ts';
import { GADGET, JUMP, type Control } from '../fight/messages.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Jumper, Way } from '../jumper.ts';
import { whirling } from '../tempest/whirled.ts';
import { landOn, meet } from './boarding.ts';
import { letGo, ride } from './carried.ts';
import { ROOF, into, outOf, trainAt, type Spot } from './cars.ts';
import { beside, onTrack, newOn, on } from './line.ts';
import { railsOf } from './rails.ts';

export { lay, railsOf, type Rails, type Riding } from './rails.ts';

/**
 * How near the middle of the train anyone has to be to be told the time, in metres. It is told in good time, as
 * browsers hear of it late.
 */
const NEAR = 52;
/** Ticks after the cowcatcher had them that they don't get on it. */
const DAZED = 60;
/** How far out from the middle of the line a canopy lies that came down on it, in metres. */
const VERGE = 5.2;
const p: Spot = { x: 0, y: 0, z: 0 };
const q: Spot = { x: 0, y: 0, z: 0 };
const here = newOn();

/** Something else has them, and so has them off it. */
const elsewhere = (b: Jumper) =>
  !!(b.rail || b.drive || b.seat || b.perch || b.mount || b.swim || b.tumble || b.snow || b.air || b.line) ||
  !!whirling(b);
/** Tells whoever is near the train the time, whatever they are up to, before anything has them for this tick. */
export function onTime(w: World, b: Jumper, tick?: number): void {
  const rails = railsOf(w);
  const last = b.train;
  const now = tick ?? (last ? last.t + 1 : undefined);
  if (!rails || now === undefined) {
    if (last) delete b.train;
    return;
  }
  const middle = trainAt(rails.plan, now).cars[3];
  const x = b.x - middle.x;
  const z = b.z - middle.z;
  if (last?.on && now - last.t < 4 && !elsewhere(b)) b.train = { t: now, on: last.on };
  else if (x * x + z * z > NEAR * NEAR) delete b.train;
  else if (last?.hit !== undefined && now - last.hit < DAZED) b.train = { t: now, hit: last.hit };
  else b.train = { t: now };
}
/** Off by themselves, on a jetpack, on wings or on their hook's line. */
function leaves(b: Jumper, k: Control, at: Body) {
  if (b.hook && k.b & GADGET && !b.gripped) return true;
  if (!(k.b & JUMP) || b.jumping || at.ground) return false;
  return !!b.jets || (!!b.wings && at.y > ROOF);
}
/** On the train, or near enough it to get on, or to be in its way. */
export const trained: Way = (w, b, m, k) => {
  const rails = railsOf(w);
  const riding = b.train;
  if (!rails || !riding || b.rail) return null;
  const train = trainAt(rails.plan, riding.t);
  if (riding.on) {
    const { c, at } = riding.on;
    const f = train.cars[c];
    into(f, b.x, b.y, b.z, p);
    const thrownOut = Math.abs(p.x - at.x) + Math.abs(p.y - at.y) + Math.abs(p.z - at.z) > 1.6;
    if (!thrownOut) {
      if (!leaves(b, k, at)) return ride(w, rails, train, b, m, k);
      letGo(b, f, riding.t);
      return null;
    }
    b.train = { t: riding.t };
  }
  return !b.line && meet(w, rails, train, b, k) ? ride(w, rails, train, b, m, k) : null;
};
/** Whoever comes down under a canopy onto the train lands on it. */
export function touchdown(w: World, b: Jumper): void {
  const rails = railsOf(w);
  if (rails && b.train && !b.ground) landOn(rails, trainAt(rails.plan, b.train.t), b);
}
/** Where a canopy lies that came down there: beside the line, if that was on it. */
export function laidOff(
  w: World,
  x: number,
  y: number,
  z: number,
  yaw: number,
): [x: number, y: number, z: number, yaw: number] {
  const spot = onTrack(w, x, y, z, 1.6) && beside(x, z);
  if (!spot) return [x, y, z, yaw];
  on(spot.s, here);
  const off = spot.off < 0 ? -VERGE : VERGE;
  const besideX = here.x - here.dz * off;
  const besideZ = here.z + here.dx * off;
  return [besideX, groundAt(w, besideX, besideZ), besideZ, yaw];
}
/**
 * Where someone was `back` ticks ago, as whoever is near the train was shown them. A browser draws the train where it
 * is by its own player's clock, and everyone on it along with it.
 */
export function broughtOn<T extends Spot>(
  w: World,
  by: Body | undefined,
  b: Body,
  at: T,
  tick: number,
  back: number,
): T {
  const rails = railsOf(w);
  const riding = (b as Jumper).train?.on;
  if (!rails || !riding || !back || !(by as Jumper | undefined)?.train) return at;
  into(trainAt(rails.plan, tick - back).cars[riding.c], at.x, at.y, at.z, p);
  outOf(trainAt(rails.plan, tick).cars[riding.c], p.x, p.y, p.z, q);
  return { ...at, x: q.x, y: q.y, z: q.z };
}
