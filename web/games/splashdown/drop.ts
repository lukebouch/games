// Walking about in the plane, going out of the back of it and coming down by parachute, changing guns, what boots and
// wings do, and whose turn it is among every other way to get about. The server and browsers both run this for every
// control, around the engine's own step.
import * as K from './fight/messages.ts';
import * as P from './fight/guns.ts';
import * as G from './fight/numbers.ts';
import { cast, type World } from '../../engine/world.ts';
import { clamp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';
import { opening } from './canopy.ts';
import { BEYOND, LIP, PACE, STANDS, fromHold, headingOf, rampAt, secondsOf, type Flight } from './flight.ts';
import { SPRING, WORN, kindOf, weightOf } from './gear.ts';
import { sprung } from './arms/rules.ts';
import { perched } from './band/perch.ts';
import { grip } from './dress/step.ts';
import { drive } from './fleet/drive.ts';
import { gadgets } from './gadgets/step.ts';
import { ridden } from './rides/step.ts';
import { laidOff, onTime, touchdown, trained } from './railway/step.ts';
import { swim } from './sea/swim.ts';
import { mounted } from './steeds/step.ts';
import { drained, onward, swept, wading } from './wave/swept.ts';
import { ballooned } from './balloons/step.ts';
import { slidesOn, snowed } from './tempest/snowed.ts';
import { blowsOn, sailed, whirled } from './tempest/whirled.ts';
import { digest, fed } from './forage/step.ts';
import { CRAWL } from './rescue/rules.ts';
import { kept } from './rescue/step.ts';
import { keepOut } from './toys/toy.ts';
import { holdAt } from './hold.ts';
import type { Jumper, Way } from './jumper.ts';

/**
 * `at` is them in the hold (hold.ts), and all else on their body follows from it: where that is on the field, and how
 * fast they go about in the plane.
 */
export type Aboard = { f: Flight; /** Ticks since it set off. */ t: number; at: P.Body };
export type { Jumper };

/** How far off the ground wings open, in metres, so that a hop doesn't waste them. */
const HIGH = 3;
/** How fast they run with nothing on them, as a share of the engine's own pace. */
const BARE = 1.2;
/** The most of it that what they carry takes off them, as with every slot full and everything on they would crawl. */
const LADEN = 0.2;
/** Which gun is in hand makes no difference: only how much they carry. */
function paceOf(b: Jumper, m: P.Weapon): number {
  let w = b.pack ?? 0;
  const bag = P.bagOf(m);
  for (let i = 0; i < bag.length; i++) w += weightOf(kindOf(bag[i]));
  for (let i = 0; i < WORN.length; i++) {
    if (b[WORN[i]]) w += weightOf(WORN[i]);
  }
  return BARE * (1 - Math.min(LADEN, w));
}
/**
 * Every way to get about once they are down, each asked in turn whether it is how they do now. Whatever none of them
 * takes is done on foot.
 */
const WAYS: readonly Way[] = [
  whirled,
  snowed,
  ballooned,
  mounted,
  swept,
  perched,
  drive,
  ridden,
  trained,
  swim,
  gadgets,
];

/** Whoever is still in goes out this far before the far shore, in metres, as they need a moment to get to the back. */
const LAST = 150;
/** How fast they are hurried out then, as a share of a run. */
const HURRIED = 2;
/** How fast they drop as they leave, at the least, in metres a second, clear of its tail. */
const SINK = 3;

/** Whether the ramp is down, `t` ticks after it set off. */
export const canJump = (a: Aboard) => rampAt(a.t * TICK) >= 1;
/** Whether it has got so far that whoever is still in is sent out. */
export const over = (a: Aboard) => a.t * TICK * PACE >= secondsOf(a.f) * PACE - BEYOND - LAST;
export function board(b: Jumper, f: Flight, n: number) {
  const [x, z, yaw] = STANDS[n % STANDS.length];
  delete b.air;
  delete b.laid;
  carry(b, { f, t: 0, at: { ...P.newBody(x, 0, z), ground: true } });
  return headingOf(f) + yaw;
}
/** Puts them on the field where they are in the plane. */
function carry(b: Jumper, a: Aboard) {
  const { at } = a;
  const h = headingOf(a.f);
  const s = Math.sin(h);
  const c = Math.cos(h);
  b.aboard = a;
  Object.assign(b, fromHold(a.f, a.t * TICK, at.x, at.y, at.z));
  b.vx = at.vx * c + at.vz * s;
  b.vy = at.vy;
  b.vz = -at.vx * s + at.vz * c;
  b.ground = at.ground;
  b.crouch = at.crouch;
  b.climb = at.climb;
  b.wade = false;
}
/** How far it is down to something, as far as `most`. */
export const heightOver = (w: World, b: P.Body, most = 400) =>
  cast(w, b.x, b.y + 0.1, b.z, 0, -1, 0, most)?.dist ?? most;

/** Like fight/guns.ts stepAndTrigger, which it calls once nobody is in the air. */
export const step: typeof P.stepAndTrigger = (w, body, m, k, wings, tick) => {
  const b = body as Jumper;
  const ball = go(w, b, m, kept(b, k), wings, tick);
  // Holding E on once a friend is up again isn't a press of it.
  if (b.tends && k.b & K.GADGET) b.gripped = true;
  return ball;
};
function go(w: World, b: Jumper, m: P.Weapon, k: K.Control, wings: boolean, tick?: number): boolean {
  const item = K.itemOf(k);
  // The gun they hold out is the one they want in hand, if they carry it.
  if (P.isGun(item) && item !== m.gun && m.bag?.some(h => h.gun === item)) P.draw(m, P.bagOf(m), item);
  b.pace = paceOf(b, m) * (b.floored ? CRAWL : 1);
  if (w.floors) grip(w, b);
  onward(b);
  blowsOn(b);
  slidesOn(b);
  digest(w, b, k);
  onTime(w, b, tick);
  if (b.aboard || b.air) {
    if (k.b & K.JUMP) b.jumping = true;
    else delete b.jumping;
    if (b.aboard) inPlane(w, b, b.aboard, k);
    else inAir(w, b, m, k);
    return false;
  }
  for (const way of WAYS) {
    const ball = way(w, b, m, k, tick);
    if (ball !== null) return ball;
  }
  // With a tide, the sea isn't where it was.
  const onFoot = (k: K.Control) => afoot(b.tide ? drained(w) : w, b, m, k, wings, tick);
  const ball = b.ate ? fed(w, b, k, onFoot) : onFoot(k);
  if (b.tide) b.wade ||= wading(w, b);
  keepOut(w, b);
  return ball;
}
/** Walking about in its hold, and off the ramp of it, or hurried off it at the end. */
function inPlane(w: World, b: Jumper, was: Aboard, k: K.Control) {
  const a = { ...was, t: was.t + 1, at: { ...was.at } };
  const out = over(a);
  a.at.pace = out ? HURRIED : b.pace;
  P.step(holdAt(a.t * TICK), a.at, out ? { ...K.IDLE, fwd: 1, yaw: Math.PI } : { ...k, yaw: k.yaw - headingOf(a.f) });
  carry(b, a);
  if (a.at.z > LIP || a.at.y < -0.3) leap(w, b, a, k);
}
function inAir(w: World, b: Jumper, m: P.Weapon, k: K.Control) {
  b.air = sailed(w, b, k);
  P.carried(w, b);
  touchdown(w, b);
  // Nobody fires on the way down, with both hands on the brakes.
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  if (!b.air) delete b.air;
  else if (b.ground || b.wade) {
    b.laid = laidOff(w, b.x, b.y, b.z, b.air.head);
    delete b.air;
  }
}
/** With their feet on the ground, or flying on wings they found, which are gone once they land. */
function afoot(w: World, b: Jumper, m: P.Weapon, k: K.Control, wings: boolean, tick?: number) {
  const stood = b.ground;
  const flew = !!b.glide;
  if (
    b.wings &&
    !flew &&
    k.b & K.JUMP &&
    !b.jumping &&
    !stood &&
    !b.climb &&
    !b.ride &&
    !b.wade &&
    !cast(w, b.x, b.y, b.z, 0, -1, 0, HIGH)
  )
    b.glide = true;
  const ball = P.stepAndTrigger(w, b, m, k, wings || (!!b.wings && !!b.glide), tick);
  if (flew && !b.glide) delete b.wings;
  if (b.boots && stood && !b.ground && k.b & K.JUMP && b.vy > G.JUMP - 1) b.vy += SPRING;
  if (b.pads) sprung(b, b.pads);
  return ball;
}
/** Off the ramp, with the plane's speed and their own. Their canopy opens at once. */
function leap(w: World, b: Jumper, a: Aboard, k: K.Control) {
  const h = headingOf(a.f);
  delete b.aboard;
  b.air = opening(k.yaw, a.f.wind);
  b.ground = b.crouch = b.climb = false;
  b.x = clamp(b.x, 1 - w.w / 2, w.w / 2 - 1);
  b.z = clamp(b.z, 1 - w.d / 2, w.d / 2 - 1);
  b.vx -= Math.sin(h) * PACE;
  b.vz -= Math.cos(h) * PACE;
  b.vy = Math.min(b.vy, -SINK);
}
