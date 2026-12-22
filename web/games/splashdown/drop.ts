// Riding the plane, jumping and coming down by parachute, changing guns, what boots and wings do, and whose turn it is among every other way to get about. The server and browsers both run this for every control, around Paintball's own step.
import * as K from '../paintball/protocol.ts';
import * as P from '../paintball/physics.ts';
import * as G from '../paintball/rules.ts';
import { cast, type World } from '../paintball/world.ts';
import { clamp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';
import { falling, fly, opened } from './canopy.ts';
import { BEYOND, HOLD_L, HOLD_W, PACE, headingOf, secondsOf, standAt, type Flight } from './flight.ts';
import { WORN, kindOf, weightOf } from './gear.ts';
import { drive } from './fleet/drive.ts';
import { gadgets } from './gadgets/step.ts';
import { ridden } from './rides/step.ts';
import { swim } from './sea/swim.ts';
import type { Jumper, Way } from './jumper.ts';

export type Aboard = { f: Flight; /** Which of STANDS. */ n: number; /** Ticks since it set off. */ t: number };
export type { Jumper };

/** What spring boots add to a jump, in metres a second: up onto what takes others a climb. */
const SPRING = 3.6;
/** How far off the ground wings open, in metres, so that a hop doesn't waste them. */
const HIGH = 3;
/** How fast they run with nothing on them, as a share of Paintball's own. */
const BARE = 1.2;
/** Which gun is in hand makes no difference: only how much they carry. */
const paceOf = (b: Jumper, m: P.Weapon) => BARE * (1 - (b.pack ?? 0) - weightOf(...P.bagOf(m).map(kindOf), ...WORN.filter(k => b[k])));
/** Every way to get about once they are down, each asked in turn whether it is how they do now. Whatever none of them takes is done on foot. */
const WAYS: readonly Way[] = [drive, ridden, swim, gadgets];

/** A canopy opens by itself this far above whatever is below, in metres: enough to fill and level out. */
export const LOW = 120;
/** Whoever is still in goes out this far before the far shore, as they carry on over it a way. */
const LAST = 90;

const gone = (a: Aboard) => a.t * TICK * PACE;
/** Over the island, with room to jump. */
export const canJump = (a: Aboard) => gone(a) > BEYOND + 4 && !over(a);
/** Whether it has got so far that whoever is still in is sent out. */
const over = (a: Aboard) => gone(a) >= secondsOf(a.f) * PACE - BEYOND - LAST;
export function board(b: Jumper, f: Flight, n: number) {
  const at = standAt(f, n, 0);
  b.x = at.x; b.y = at.y; b.z = at.z; b.vx = b.vy = b.vz = 0; b.ground = true; b.aboard = { f, n, t: 0 }; delete b.air; delete b.laid;
  return at.yaw;
}
/** How far it is down to something, as far as `most`. */
export const heightOver = (w: World, b: P.Body, most = 400) => cast(w, b.x, b.y + 0.1, b.z, 0, -1, 0, most)?.dist ?? most;

/** Like physics.ts stepAndTrigger, which it calls once nobody is in the air. */
export const step: typeof P.stepAndTrigger = (w, body, m, k, wings, tick, drops) => {
  const b = body as Jumper, item = K.itemOf(k);
  // The gun they hold out is the one they want in hand, if they carry it.
  if (P.isGun(item) && item !== m.gun && m.bag?.some(h => h.gun === item)) P.draw(m, P.bagOf(m), item);
  b.pace = paceOf(b, m);
  if (!b.aboard && !b.air) {
    for (const way of WAYS) { const ball = way(w, b, m, k, tick); if (ball !== null) return ball; }
    return afoot(w, b, m, k, wings, tick, drops);
  }
  const press = !!(k.b & K.JUMP) && !b.jumping;
  if (k.b & K.JUMP) b.jumping = true; else delete b.jumping;
  if (b.aboard) {
    const a = b.aboard = { ...b.aboard, t: b.aboard.t + 1 }, at = standAt(a.f, a.n, a.t * TICK);
    b.x = at.x; b.y = at.y; b.z = at.z; b.vx = b.vy = b.vz = 0; b.ground = true;
    if (press && canJump(a) || over(a)) leap(w, b, a, k);
    return false;
  }
  let a = b.air!;
  if (!a.open && (press || heightOver(w, b, LOW) < LOW)) a = opened(a);
  b.air = fly(b, a, k, w.w / 2, w.d / 2);
  P.carried(w, b);
  // Nobody fires on the way down, with both hands on the brakes.
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  if (b.ground || b.wade) { b.laid = [b.x, b.y, b.z, b.air.head]; delete b.air; }
  return false;
};
/** With their feet on the ground, or flying on wings they found, which are gone once they land. */
function afoot(w: World, b: Jumper, m: P.Weapon, k: K.Control, wings: boolean, tick?: number, drops?: boolean) {
  const stood = b.ground, flew = !!b.glide;
  if (b.wings && !flew && k.b & K.JUMP && !b.jumping && !stood && !b.climb && !b.ride && !b.wade && !cast(w, b.x, b.y, b.z, 0, -1, 0, HIGH)) b.glide = true;
  const ball = P.stepAndTrigger(w, b, m, k, wings || !!b.wings && !!b.glide, tick, drops);
  if (flew && !b.glide) delete b.wings;
  if (b.boots && stood && !b.ground && k.b & K.JUMP && b.vy > G.JUMP - 1) b.vy += SPRING;
  return ball;
}
/** Out of the nearest way out, clear of the plane, with its speed and a push. */
function leap(w: World, b: Jumper, a: Aboard, k: K.Control) {
  const out = standAt(a.f, a.n, 0).yaw, back = Math.abs(Math.cos(out - headingOf(a.f)) + 1) < 0.1, far = back ? HOLD_L / 4 : HOLD_W / 4;
  const h = headingOf(a.f), ox = -Math.sin(out), oz = -Math.cos(out);
  delete b.aboard;
  b.air = falling(k.yaw); b.ground = false;
  b.x = clamp(b.x + ox * far, 1 - w.w / 2, w.w / 2 - 1); b.z = clamp(b.z + oz * far, 1 - w.d / 2, w.d / 2 - 1); b.y -= 0.3;
  b.vx = -Math.sin(h) * PACE + ox * 4; b.vz = -Math.cos(h) * PACE + oz * 4; b.vy = -1;
}
