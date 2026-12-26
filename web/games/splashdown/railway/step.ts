// Getting on the train, walking about in it while it goes, getting off, and getting out of its way, a tick at a time.
// The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { cast, groundAt, ladderAt, slide, type World } from '../../../engine/world.ts';
import { SPRING } from '../gear.ts';
import type { Jumper, Way } from '../jumper.ts';
import { whirling } from '../tempest/whirled.ts';
import {
  BELL,
  BOARD,
  CARS,
  FLOOR,
  ROOF,
  SIDE,
  WHISTLE,
  insides,
  into,
  outOf,
  trainAt,
  type Frame,
  type Spot,
  type Train,
} from './cars.ts';
import { beside, inTheWay, newOn, on } from './line.ts';
import type { Plan } from './plan.ts';

/**
 * Kept while they are near the train, which goes by the match's clock, and browsers aren't given that: the tick of
 * their last control. `on` is which car they are in and how they stand in it, as if it were the ground (hold.ts does
 * the same for the plane).
 */
export type Riding = {
  t: number;
  /** When the cowcatcher last had them, for a moment after. */ hit?: number;
  on?: { c: number; at: P.Body };
};
/** The train in one match: when it is where, and its cars as they are today. */
export type Rails = { plan: Plan; in: readonly World[] };
const rails = new WeakMap<World, Rails>();
/** Has a train go round in a world, for whoever moves about in it. */
export function lay(w: World, plan: Plan): Rails {
  const had = rails.get(w);
  if (had?.plan === plan) return had;
  const q = { plan, in: insides(plan.seed) };
  rails.set(w, q);
  return q;
}
export const railsOf = (w: World) => rails.get(w);

const R = G.HALF;
/**
 * How near the middle of the train anyone has to be to be told the time, in metres. It is told in good time, as
 * browsers hear of it late.
 */
const NEAR = 52;
/**
 * The fastest it may go by someone and still be got onto from beside it, in metres a second: with a run up, so that
 * whoever only stands there is brushed aside.
 */
const CATCH = 5.6;
/** How far ahead of the train they duck for whatever is low over the roof, in seconds. */
const DUCK = 0.35;
/** What the cowcatcher does to whoever it catches: how hard it throws them to the side, and up. */
const TOSS = 5.6;
const HOP = 4.6;
const DAZED = 60;
/** How high a step up they try, highest first, as a doorway leaves no room for the most. */
const UPS = [G.STEP_UP, 0.28, 0.12];
const NONE = [0.02];
const p: Spot = { x: 0, y: 0, z: 0 };
const q: Spot = { x: 0, y: 0, z: 0 };

/** From the middle of a car to where the next one has whoever walks on. */
const reach = CARS.map((c, i) => ({
  fore: i ? c.half + (CARS[i - 1].ahead - CARS[i - 1].half - c.ahead - c.half) / 2 : 4.2 + R + 0.02,
  aft: i < CARS.length - 1 ? c.half + (c.ahead - c.half - CARS[i + 1].ahead - CARS[i + 1].half) / 2 : c.half + R + 0.02,
}));
/** The way a car faces, as a yaw. */
export const headOf = (f: Frame) => Math.atan2(-f.fx, -f.fz);
const across = (f: Frame, x: number, z: number) => z * f.fx - x * f.fz;
const back = (f: Frame, x: number, z: number) => -(x * f.fx + z * f.fz);

/** Lets go of them, with the train's own speed. */
function off(b: Jumper, f: Frame, t: number) {
  const { vx, vy, vz } = b.train!.on!.at;
  b.vx = -f.fz * vx - f.fx * vz + f.fx * f.v;
  b.vz = f.fx * vx - f.fz * vz + f.fz * f.v;
  b.vy = vy + f.up * f.v;
  b.ground = b.climb = false;
  b.train = { t };
}
function ride(w: World, all: Rails, t: Train, b: Jumper, m: P.Weapon, k: K.Control): boolean {
  let { c } = b.train!.on!;
  let f = t.cars[c];
  const was = b.train!.on!.at;
  const at: P.Body = { ...was, pace: b.pace };
  // They duck by themselves for a tunnel, or whatever else is too low for them on the roof.
  outOf(f, at.x, at.y, at.z, p);
  const far = f.v * DUCK;
  const low = !P.fits(w, p.x, p.y, p.z) || !P.fits(w, p.x + f.fx * far, p.y + f.up * far, p.z + f.fz * far);
  P.step(all.in[c], at, K.tidy({ ...k, b: low ? k.b | K.CROUCH : k.b, yaw: k.yaw - headOf(f) }));
  if (b.boots && was.ground && !at.ground && k.b & K.JUMP && at.vy > G.JUMP - 1) at.vy += SPRING;
  // From one car into the next, which on a bend faces another way.
  const n = at.z < -reach[c].fore && c > 0 ? c - 1 : at.z > reach[c].aft && c < CARS.length - 1 ? c + 1 : c;
  if (n !== c) {
    const g = t.cars[n];
    const vx = -f.fz * at.vx - f.fx * at.vz;
    const vz = f.fx * at.vx - f.fz * at.vz;
    outOf(f, at.x, at.y, at.z, p);
    into(g, p.x, p.y, p.z, q);
    at.x = q.x;
    at.z = q.z;
    at.y = at.ground ? Math.max(q.y, at.y) : q.y;
    at.vx = across(g, vx, vz);
    at.vz = back(g, vx, vz);
    c = n;
    f = g;
  }
  const side = at.x > 0 ? 1 : -1;
  const tall = P.heightOf(at);
  outOf(f, at.x, at.y, at.z, p);
  if (!P.fits(w, p.x, p.y, p.z, tall)) {
    // The island is in the way: they stop short of it in the car, or are pushed further in, or get swept off.
    const ways: readonly (readonly [number, number, number])[] = [
      [at.x, was.y, at.z],
      [was.x, at.y, was.z],
      [was.x, was.y, was.z],
      [side * Math.max(0, side * at.x - 0.3), at.y, at.z],
      [side * 0.9, Math.max(at.y, FLOOR + 0.01), at.z],
      [0, at.y, at.z],
    ];
    const clear =
      n === b.train!.on!.c &&
      ways.find(([x, y, z]) => {
        outOf(f, x, y, z, p);
        return P.fits(w, p.x, p.y, p.z, G.LOW) && P.fits(all.in[c], x, y, z, G.LOW);
      });
    // Over a platform they only walk on, at the height they were, and whoever comes down on the island beside it stands
    // there. With something in front of them they still fall.
    const lands = at.vy < 0;
    if (clear === ways[0]) {
      at.vy = 0;
      at.ground ||= was.ground || lands;
    } else {
      at.vx = at.vz = 0;
      if (clear !== ways[1]) {
        at.vy = 0;
        at.ground ||= clear === ways[2] && lands;
      }
    }
    if (clear) {
      [at.x, at.y, at.z] = clear;
      outOf(f, at.x, at.y, at.z, p);
      if (!P.fits(w, p.x, p.y, p.z, tall)) at.crouch = true;
    } else {
      outOf(f, at.x, at.y, at.z, p);
    }
  }
  b.train = { t: t.tick, on: { c, at } };
  b.x = p.x;
  b.y = p.y;
  b.z = p.z;
  b.vx = -f.fz * at.vx - f.fx * at.vz;
  b.vz = f.fx * at.vx - f.fz * at.vz;
  b.vy = at.vy;
  b.ground = at.ground;
  b.crouch = at.crouch;
  b.climb = at.climb;
  b.wade = false;
  if (at.jumping) b.jumping = true;
  else delete b.jumping;
  const ball = P.trigger(m, k, b);
  if (
    Math.abs(at.x) > BOARD + R + 0.02 ||
    (at.y < 0.2 && !at.ground) ||
    at.z < -reach[c].fore ||
    at.z > reach[c].aft ||
    at.y > 9
  ) {
    off(b, f, t.tick);
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }
  return ball;
}

/** Lands them in a car, or has them step up into it. */
function aboard(b: Jumper, f: Frame, c: number, y: number, t: number) {
  const vx = b.vx - f.fx * f.v;
  const vz = b.vz - f.fz * f.v;
  b.train = {
    t,
    on: {
      c,
      at: {
        x: p.x,
        y,
        z: p.z,
        vx: across(f, vx, vz),
        vy: 0,
        vz: back(f, vx, vz),
        crouch: b.crouch,
        ground: true,
        climb: false,
        wade: false,
        side: G.SOLO,
        ...(b.jumping ? { jumping: true as const } : {}),
      },
    },
  };
  delete b.glide;
  delete b.line;
  delete b.rail;
  delete b.swim;
}
/** Out of the way of a car that is where they are: beside it if there is room, or up on a platform. */
function aside(w: World, f: Frame, inside: World, b: Jumper) {
  const s = p.x < 0 ? -1 : 1;
  const y = p.y;
  const z = p.z;
  for (const [way, up] of [
    [s, 0],
    [s, 0.6],
    [s, 1.12],
    [-s, 0],
    [-s, 1.12],
  ]) {
    for (let x = way === s ? Math.max(0.9, Math.abs(p.x)) : 1.6; x < 2.2; x += 0.06) {
      if (!P.fits(inside, way * x, y + up, z)) continue;
      outOf(f, way * x, y + up, z, q);
      if (!P.fits(w, q.x, q.y, q.z)) continue;
      b.x = q.x;
      b.y = q.y;
      b.z = q.z;
      // No longer walking into it, and never dragged along.
      const out = across(f, b.vx, b.vz) * way;
      const add = Math.max(0, 1.2 - out) * way;
      b.vx -= f.fz * add;
      b.vz += f.fx * add;
      return;
    }
  }
}
/** Someone on foot who is where the train is: they step up into it, land on it, or are put out of its way. */
function meet(w: World, all: Rails, t: Train, b: Jumper, k: K.Control): boolean {
  const s = Math.sin(k.yaw);
  const e = Math.cos(k.yaw);
  const gx = e * k.side - s * k.fwd;
  const gz = -s * k.side - e * k.fwd;
  for (let c = 0; c < CARS.length; c++) {
    const f = t.cars[c];
    into(f, b.x, b.y, b.z, p);
    if (p.x > 2 || p.x < -2 || p.y < -1.9 || p.y > 5 || p.z < -reach[c].fore - 0.4 || p.z > reach[c].aft + 0.4)
      continue;
    const inside = all.in[c];
    const hit = !P.fits(inside, p.x, p.y, p.z);
    const dvx = b.vx - f.fx * f.v;
    const dvz = b.vz - f.fz * f.v;
    const by = b.train!.hit === undefined ? Math.abs(back(f, dvx, dvz)) : Infinity;
    // Whatever is right under their feet, or no higher than a step up.
    // Whoever only stands there isn't scooped up as it goes by.
    const sure =
      by < CATCH && (across(f, gx, gz) * (p.x < 0 ? -1 : 1) < -0.3 || !b.ground || (by < 1 && gx * gx + gz * gz > 0.1));
    if (b.vy < 3.2 && (!hit || sure)) {
      for (const up of hit ? UPS : NONE) {
        if (P.fits(inside, p.x, p.y + up, p.z)) {
          const down = up + (b.ground ? 0.02 : 0.14);
          const d = slide(inside, 1, -down, p.x - R, p.y + up, p.z - R, p.x + R, p.y + up + G.TALL, p.z + R);
          if (d > -down + 1e-9) {
            aboard(b, f, c, p.y + up + d, t.tick);
            return true;
          }
        }
      }
    }
    // Rungs, for whoever goes at them.
    const l = ladderAt(inside, p.x, p.y, p.z, R);
    if (l && !hit && by < CATCH && -(across(f, gx, gz) * l.nx + back(f, gx, gz) * l.nz) > 0.3) {
      aboard(b, f, c, p.y, t.tick);
      return true;
    }
    if (!hit) continue;
    const front = c === 0 && f.v > 0.6 && p.z < -2.9;
    const rear = c === CARS.length - 1 && f.v < -0.6 && p.z > 2.6;
    if ((front || rear) && Math.abs(p.x) < SIDE + R) {
      // The cowcatcher puts them off to the side they are nearer, ahead of the wheels, or to the other if that one is
      // walled in.
      const y = p.y + 0.1;
      const z = front ? -4.2 - R - 0.02 : 3 + R + 0.02;
      const v = f.v * 1.05;
      const near = p.x < 0 ? -1 : 1;
      const open = (s: number) => {
        outOf(f, s * 2.1, y + 0.4, z - v * 0.2, q);
        return P.fits(w, q.x, q.y, q.z);
      };
      const s = !open(near) && open(-near) ? -near : near;
      outOf(f, p.x, y, z, q);
      if (P.fits(w, q.x, q.y, q.z)) {
        b.x = q.x;
        b.y = q.y;
        b.z = q.z;
        b.vx = f.fx * v - f.fz * s * TOSS;
        b.vz = f.fz * v + f.fx * s * TOSS;
        b.vy = HOP;
        b.ground = b.climb = false;
        b.train = { t: t.tick, hit: t.tick };
        return false;
      }
    }
    aside(w, f, inside, b);
  }
  return false;
}

/** Tells whoever is near the train the time, whatever they are up to, before anything has them for this tick. */
export function onTime(w: World, b: Jumper, tick?: number): void {
  const all = rails.get(w);
  const r = b.train;
  const now = tick ?? (r ? r.t + 1 : undefined);
  if (!all || now === undefined) {
    if (r) delete b.train;
    return;
  }
  const mid = trainAt(all.plan, now).cars[3];
  const x = b.x - mid.x;
  const z = b.z - mid.z;
  // Whatever else has them now has them off it.
  const on =
    r?.on &&
    now - r.t < 4 &&
    !b.rail &&
    !b.drive &&
    !b.seat &&
    !b.perch &&
    !b.mount &&
    !b.swim &&
    !b.tumble &&
    !b.snow &&
    !whirling(b) &&
    !b.air &&
    !b.line
      ? r.on
      : undefined;
  if (!on && x * x + z * z > NEAR * NEAR) {
    if (r) delete b.train;
    return;
  }
  b.train = on ? { t: now, on } : r?.hit !== undefined && now - r.hit < DAZED ? { t: now, hit: r.hit } : { t: now };
}
/** On the train, or near enough it to get on, or to be in its way. */
export const trained: Way = (w, b, m, k) => {
  const all = rails.get(w);
  const r = b.train;
  if (!all || !r || b.rail) return null;
  const t = trainAt(all.plan, r.t);
  if (r.on) {
    // Thrown out of it by something, or off by themselves on a jetpack, on wings or on their hook's line.
    const { c, at } = r.on;
    const f = t.cars[c];
    into(f, b.x, b.y, b.z, p);
    if (Math.abs(p.x - at.x) + Math.abs(p.y - at.y) + Math.abs(p.z - at.z) > 1.6) b.train = { t: r.t };
    else if (
      (b.jets && k.b & K.JUMP && !b.jumping && !at.ground) ||
      (b.wings && k.b & K.JUMP && !b.jumping && !at.ground && at.y > ROOF) ||
      (b.hook && k.b & K.GADGET && !b.gripped)
    ) {
      off(b, f, r.t);
      return null;
    } else {
      return ride(w, all, t, b, m, k);
    }
  }
  return !b.line && meet(w, all, t, b, k) ? ride(w, all, t, b, m, k) : null;
};
/** Whoever comes down under a canopy onto the train lands on it. */
export function touchdown(w: World, b: Jumper): void {
  const all = rails.get(w);
  const r = b.train;
  if (!all || !r || b.ground) return;
  const t = trainAt(all.plan, r.t);
  for (let c = 0; c < CARS.length; c++) {
    const f = t.cars[c];
    into(f, b.x, b.y, b.z, p);
    if (
      p.x > SIDE + R ||
      p.x < -SIDE - R ||
      p.y < 0 ||
      p.y > 5 ||
      p.z < -CARS[c].half - R ||
      p.z > CARS[c].half + R ||
      P.fits(all.in[c], p.x, p.y, p.z)
    )
      continue;
    for (let up = 0.1; up < 0.75; up += 0.1) {
      if (P.fits(all.in[c], p.x, p.y + up, p.z)) {
        aboard(b, f, c, p.y + up, r.t);
        b.ground = true;
        return;
      }
    }
  }
}
/** Where a canopy lies that came down there: beside the line, if that was on it. */
export function laidOff(
  w: World,
  x: number,
  y: number,
  z: number,
  yaw: number,
): [x: number, y: number, z: number, yaw: number] {
  const q = inTheWay(x, y, z, 1.6) && beside(x, z);
  if (!q) return [x, y, z, yaw];
  on(q.s, here);
  const o = q.off < 0 ? -5.2 : 5.2;
  const a = here.x - here.dz * o;
  const b = here.z + here.dx * o;
  return [a, groundAt(w, a, b), b, yaw];
}
const here = newOn();
/**
 * Where someone was `back` ticks ago, as whoever is near the train was shown them. A browser draws the train where it
 * is by its own player's clock, and everyone on it along with it.
 */
export function broughtOn<T extends Spot>(
  w: World,
  by: P.Body | undefined,
  b: P.Body,
  at: T,
  tick: number,
  back: number,
): T {
  const all = rails.get(w);
  const on = (b as Jumper).train?.on;
  if (!all || !on || !back || !(by as Jumper | undefined)?.train) return at;
  into(trainAt(all.plan, tick - back).cars[on.c], at.x, at.y, at.z, p);
  outOf(trainAt(all.plan, tick).cars[on.c], p.x, p.y, p.z, q);
  return { ...at, x: q.x, y: q.y, z: q.z };
}

/** How near a ball has to come to the bell or the whistle to ring or blow it, in metres. */
const KNOCK = 0.34;
const a: Spot = { x: 0, y: 0, z: 0 };
const b: Spot = { x: 0, y: 0, z: 0 };
/**
 * The first thing of the train's in the way of a ball or a look, as how far along that is, 0 to 1, and which car and
 * what of it: -1 for the bell, -2 for the whistle.
 */
export function inWay(
  all: Rails,
  t: Train,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  bells = false,
): { f: number; c: number; box: number } | null {
  const mid = t.cars[3];
  const l2 = dx * dx + dz * dz;
  const u = l2 ? Math.max(0, Math.min(1, ((mid.x - ox) * dx + (mid.z - oz) * dz) / l2)) : 0;
  const qx = ox + dx * u - mid.x;
  const qz = oz + dz * u - mid.z;
  if (qx * qx + qz * qz > 27 * 27) return null;
  let best: { f: number; c: number; box: number } | null = null;
  const l = Math.sqrt(l2 + dy * dy);
  if (!l) return null;
  for (let c = 0; c < CARS.length; c++) {
    const f = t.cars[c];
    into(f, ox, oy, oz, a);
    into(f, ox + dx, oy + dy, oz + dz, b);
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const ez = b.z - a.z;
    const far = CARS[c].half + 1.2;
    if (
      (a.x > 1.8 && b.x > 1.8) ||
      (a.x < -1.8 && b.x < -1.8) ||
      (a.z > far && b.z > far) ||
      (a.z < -far && b.z < -far) ||
      (a.y > 4.4 && b.y > 4.4) ||
      (a.y < 0 && b.y < 0)
    )
      continue;
    const e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const h = cast(all.in[c], a.x, a.y, a.z, ex / e, ey / e, ez / e, e);
    if (h && h.box >= 0 && (!best || h.dist / e < best.f)) best = { f: h.dist / e, c, box: h.box };
    if (bells && c === 0)
      [BELL, WHISTLE].forEach((q, i) => {
        const g = Math.max(0, Math.min(1, ((q.x - a.x) * ex + (q.y - a.y) * ey + (q.z - a.z) * ez) / (e * e)));
        if (
          (a.x + ex * g - q.x) ** 2 + (a.y + ey * g - q.y) ** 2 + (a.z + ez * g - q.z) ** 2 < KNOCK * KNOCK &&
          (!best || g <= best.f + 0.4 / e)
        )
          best = { f: Math.min(1, g), c, box: -1 - i };
      });
  }
  return best;
}
