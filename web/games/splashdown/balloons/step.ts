// Standing in a balloon's basket, a tick at a time: working the burner, walking about in it a little, and shooting over
// the side. The server and browsers both run it.
import { CROUCH, GADGET, JUMP } from '../fight/messages.ts';
import { fits, trigger, unstick } from '../fight/guns.ts';
import { RUN } from '../fight/numbers.ts';
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { limit } from '../exact.ts';
import type { Jumper, Way } from '../jumper.ts';
import { BURNS, VENTS, fly, type Balloon } from './fly.ts';
import { BASKET } from './shape.ts';

/**
 * What Jumper.rail is for whoever is in a balloon: which one, for how many ticks, and where in it, `r` metres to its
 * right and `d` toward its back, with how fast they walk that way.
 */
export type Aboard = {
  on: 'balloon';
  n: number;
  t: number;
  r: number;
  d: number;
  vr: number;
  vd: number;
  /** They have the burner. */ pilot: boolean;
  /** For a robot, what it does at the burner: BURNS and VENTS. */ does?: number;
  /** The balloon itself, for their browser to carry on from. The one at the burner decides how it goes. */ q: Balloon;
};
/**
 * How fast anyone walks about in a basket, as a share of a run, and how soon they are going that fast, in metres a
 * second a second.
 */
const PACE = 0.42;
const QUICK = 26;

/** Puts someone in their place in it. They lean with its floor. */
export function stand(b: Jumper, { r, d, q }: Pick<Aboard, 'r' | 'd' | 'q'>) {
  const x = r * q.c + d * q.s;
  const z = d * q.c - r * q.s;
  b.x = q.x + x;
  b.y = q.y + BASKET.floor - q.ax * x - q.az * z;
  b.z = q.z + z;
}
/** Whether they are where they could climb into one at all. */
export const free = (b: Jumper) =>
  !b.rail &&
  !b.mount &&
  !b.aboard &&
  !b.air &&
  !b.drive &&
  !b.seat &&
  !b.ride &&
  !b.tumble &&
  !b.snow &&
  !b.perch &&
  !(b.whirl && b.whirl.t >= 0);
/** How far a point is from the side of its basket, on the level: 0 inside it. */
export function besideOf(q: { x: number; z: number; c: number; s: number }, x: number, z: number): number {
  const dx = x - q.x;
  const dz = z - q.z;
  const r = Math.max(0, Math.abs(dx * q.c - dz * q.s) - BASKET.half);
  const d = Math.max(0, Math.abs(dx * q.s + dz * q.c) - BASKET.half);
  return Math.sqrt(r * r + d * d);
}
/** Whether feet at `y` are level enough with one to climb in: from the ground, or out of the air. */
export const levelWith = (q: { y: number }, y: number) => y > q.y - 2 && y < q.y + 2.6;

/** The ways round they try to get out, the nearest to where they look first, and how far up from there. */
const ROUND = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.14];
const UPS = [0, 0.55, 1.1];
/** From the middle of a basket to clear of its side. */
const CLEAR = 1.62;
/** Puts them beside it at about `y`, the nearest way round to `yaw` that has room, or says there is none. */
function putBeside(w: World, b: Jumper, q: Balloon, yaw: number, y: number): boolean {
  for (const round of ROUND) {
    const s = Math.sin(yaw + round);
    const c = Math.cos(yaw + round);
    const far = CLEAR / Math.max(Math.abs(s * q.c - c * q.s), Math.abs(s * q.s + c * q.c));
    const x = q.x - s * far;
    const z = q.z - c * far;
    const up = UPS.find(up => fits(w, x, y + up, z));
    if (up === undefined) continue;
    b.x = x;
    b.y = y + up;
    b.z = z;
    return true;
  }
  return false;
}
/**
 * Out over the side the way they look, with the balloon's own speed. Their parachute opens for them if they ask and
 * there is room to fall, as from a cable car (rides/step.ts).
 */
export function over(w: World, b: Jumper, yaw: number, high: boolean) {
  const { q } = b.rail as Aboard;
  delete b.rail;
  if (!putBeside(w, b, q, yaw, high ? q.y + 0.5 : q.y + 0.02)) {
    b.y = q.y + BASKET.high + 0.1;
    if (!fits(w, b.x, b.y, b.z)) unstick(w, b);
  }
  b.ground = b.crouch = b.climb = false;
  b.vx = q.vx;
  b.vy = 0;
  b.vz = q.vz;
  if (!high) return;
  b.rail = { on: 'flung', n: -1, t: 0 };
  b.vx = q.vx - Math.sin(yaw) * 4;
  b.vz = q.vz - Math.cos(yaw) * 4;
  b.vy = Math.max(0, q.vy) + 3.5;
}

/** What is done at the burner: by whoever has it, or as it was told to the others. */
function burning({ pilot, does, q }: Aboard, keys: number) {
  if (!pilot) return q.on;
  return does ?? (keys & JUMP ? BURNS : 0) | (keys & CROUCH ? VENTS : 0);
}
/** Where in it they walk to in a tick, at `right` and `back` metres a second in the end. */
function walk(at: Aboard, right: number, back: number): Pick<Aboard, 'r' | 'd' | 'vr' | 'vd'> {
  const moreR = right - at.vr;
  const moreD = back - at.vd;
  const more = Math.sqrt(moreR * moreR + moreD * moreD);
  const share = more > QUICK * TICK ? (QUICK * TICK) / more : 1;
  const vr = at.vr + moreR * share;
  const vd = at.vd + moreD * share;
  const toR = at.r + vr * TICK;
  const toD = at.d + vd * TICK;
  const r = limit(toR, -BASKET.room, BASKET.room);
  const d = limit(toD, -BASKET.room, BASKET.room);
  return { r, d, vr: r === toR ? vr : 0, vd: d === toD ? vd : 0 };
}
export const ballooned: Way = (w, b, m, k) => {
  const at = b.rail;
  if (at?.on !== 'balloon') return null;
  // What they would do on foot is down already when they are out of it again.
  if (k.b & JUMP) b.jumping = true;
  else delete b.jumping;
  if (k.b & GADGET) b.gripped = true;
  else delete b.gripped;
  const on = burning(at, k.b);
  const q = fly(w, at.q, !!(on & BURNS), !!(on & VENTS), b);
  // The crouch key is the vent for whoever has the burner, so only the others can duck.
  b.crouch = !at.pilot && !!(k.b & CROUCH);
  let { side, fwd } = k;
  const len = Math.sqrt(side * side + fwd * fwd);
  if (len > 1) {
    side /= len;
    fwd /= len;
  }
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const pace = RUN * PACE * (b.crouch ? 0.5 : 1);
  const x = (c * side - s * fwd) * pace;
  const z = (-s * side - c * fwd) * pace;
  // Turned into the basket's own right and back.
  const { r, d, vr, vd } = walk(at, x * q.c - z * q.s, x * q.s + z * q.c);
  b.rail = { ...at, t: at.t + 1, r, d, vr, vd, q };
  stand(b, b.rail);
  b.vx = vr * q.c + vd * q.s;
  b.vz = vd * q.c - vr * q.s;
  b.vy = 0;
  b.ground = true;
  b.climb = b.wade = false;
  delete b.swim;
  delete b.glide;
  delete b.line;
  delete b.jet;
  return trigger(m, k, b);
};
