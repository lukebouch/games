// Standing in a balloon's basket, a tick at a time: working the burner, walking about in it a little, and shooting over
// the side. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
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
const lim = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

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

/**
 * Out over the side the way they look, with the balloon's own speed. Their parachute opens for them if they ask and
 * there is room to fall, as from a cable car (rides/step.ts).
 */
export function over(w: World, b: Jumper, yaw: number, high: boolean) {
  const r = b.rail as Aboard;
  const { q } = r;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const y = high ? q.y + 0.5 : q.y + 0.02;
  delete b.rail;
  // The nearest way round to where they look that has room.
  let done = false;
  for (const a of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.14]) {
    const sa = Math.sin(yaw + a);
    const ca = Math.cos(yaw + a);
    const l = 1.62 / Math.max(Math.abs(sa * q.c - ca * q.s), Math.abs(sa * q.s + ca * q.c));
    const x = q.x - sa * l;
    const z = q.z - ca * l;
    for (const up of [0, 0.55, 1.1]) {
      if (P.fits(w, x, y + up, z)) {
        b.x = x;
        b.y = y + up;
        b.z = z;
        done = true;
        break;
      }
    }
    if (done) break;
  }
  if (!done) {
    b.y = q.y + BASKET.high + 0.1;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }
  b.ground = b.crouch = b.climb = false;
  if (high) {
    b.rail = { on: 'flung', n: -1, t: 0 };
    b.vx = q.vx - s * 4;
    b.vz = q.vz - c * 4;
    b.vy = Math.max(0, q.vy) + 3.5;
  } else {
    b.vx = q.vx;
    b.vz = q.vz;
    b.vy = 0;
  }
}

export const ballooned: Way = (w, b, m, k) => {
  const at = b.rail;
  if (at?.on !== 'balloon') return null;
  // What they would do on foot is down already when they are out of it again.
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  if (k.b & K.GADGET) b.gripped = true;
  else delete b.gripped;
  const { pilot, does, q: was } = at;
  const on = !pilot ? was.on : (does ?? (k.b & K.JUMP ? BURNS : 0) | (k.b & K.CROUCH ? VENTS : 0));
  const q = fly(w, was, !!(on & BURNS), !!(on & VENTS), b);
  // The crouch key is the vent for whoever has the burner, so only the others can duck.
  b.crouch = !pilot && !!(k.b & K.CROUCH);
  let { side, fwd } = k;
  const len = Math.sqrt(side * side + fwd * fwd);
  if (len > 1) {
    side /= len;
    fwd /= len;
  }
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const v = G.RUN * PACE * (b.crouch ? 0.5 : 1);
  const wx = (c * side - s * fwd) * v;
  const wz = (-s * side - c * fwd) * v;
  // Turned into the basket's own right and back.
  const er = wx * q.c - wz * q.s - at.vr;
  const ed = wx * q.s + wz * q.c - at.vd;
  const e = Math.sqrt(er * er + ed * ed);
  const a = e > QUICK * TICK ? (QUICK * TICK) / e : 1;
  let vr = at.vr + er * a;
  let vd = at.vd + ed * a;
  const to = at.r + vr * TICK;
  const by = at.d + vd * TICK;
  const r = lim(to, -BASKET.room, BASKET.room);
  const d = lim(by, -BASKET.room, BASKET.room);
  if (r !== to) vr = 0;
  if (d !== by) vd = 0;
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
  return P.trigger(m, k, b);
};
