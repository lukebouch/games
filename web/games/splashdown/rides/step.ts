// Being carried along by the island's rides and thrown by them, a tick at a time. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { cast, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { opening } from '../canopy.ts';
import type { Jumper, Way } from '../jumper.ts';
import { seaAt } from '../sea/surface.ts';
import type { Aboard } from '../balloons/step.ts';
import { GATE } from './hull.ts';
import {
  BANG,
  CAP,
  CAR,
  ENDS,
  LOADED,
  MAST,
  PULL,
  SNOUT,
  SPOUT,
  barrelAt,
  carAt,
  climbAt,
  ease,
  gushAt,
  hangAt,
  newCar,
  ridesOf,
  stretchAt,
  type Cannon,
  type Point,
  type Rides,
  type Zip,
} from './lines.ts';

/**
 * What has them. `n` is its place among the world's marks, or for a cable car its line's among them, and `t` how many
 * ticks it has had them.
 */
export type Rail =
  /**
   * Hanging from a zip line, `u` of the way along at `v` metres a second. x, y and z are how far they have yet to swing
   * in under it.
   */
  | { on: 'zip'; n: number; t: number; u: number; v: number; x: number; y: number; z: number }
  /** In cable car `c`, `f` metres ahead of the middle of its floor and `g` to the right of it, and how fast they walk that way in it. */
  | { on: 'car'; n: number; t: number; c: 0 | 1; f: number; g: number; vf: number; vg: number }
  /** Getting into a cannon, and waiting in its barrel. x, y and z are where they got in. */
  | { on: 'barrel'; n: number; t: number; x: number; y: number; z: number }
  | { on: 'shot' | 'flung'; n: number; t: number }
  /** In a balloon's basket, which balloons/step.ts sees to. */
  | Aboard;
/**
 * Kept while they are near a ride that goes by the match's clock, which browsers aren't given: the tick of their last
 * control. `busy` is the server saying that the ride there isn't theirs to take just now.
 */
export type By = { t: number; busy?: true };

const sq = Math.sqrt;
const lim = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/**
 * Zip lines: the most and least they do in metres a second, what gives them a push on the flat, how hard a slope pulls
 * and the air holds back, and the brakes at the end, which leave them running.
 */
const FAST = 18;
const SLOW = 4;
const SHOVE = 1.6;
const SLOPE = 15;
const DRAG = 0.0165;
const BRAKES = 14;
const OFF = 6;
/** How near the handle takes them, in metres. */
const GRAB = 0.85;
/** How far there must be to fall for a parachute to be worth opening. */
export const DROP = 13;
/** Ticks after letting go of anything before it can have them again. */
const AGAIN = 34;
/** The speed anyone lands at out of a cannon, whatever they came down at. */
const ROLL = 3;
/** How anyone being carried holds a gun: as if they were walking. */
const STEADY: P.Body = { ...P.newBody(0, 0, 0), ground: true, vx: 2 };
const SIDES = [0, 1] as const;
const at = newCar();
const gush = { warn: 0, up: 0, since: 0 };
const way: Point = { x: 0, y: 0, z: 0 };

const near = (b: Jumper, x: number, z: number, r: number) => (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) < r * r;
/** Whether they are by something that goes by the clock, or that others may be on. */
const timed = (all: Rides, b: Jumper) =>
  b.rail?.on === 'car' ||
  all.zips.some(q => near(b, q.x0, q.z0, 8) && b.y > q.y0 - 8) ||
  all.geysers.some(g => near(b, g.x, g.z, 12)) ||
  all.cables.some(c => c.stops.some(s => near(b, s.x, s.z, 18)));
/** Whether jump was pressed just now, for a way of moving that reads it itself. */
function pressed(b: Jumper, k: K.Control) {
  const was = b.jumping;
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  return !!(k.b & K.JUMP) && !was;
}
const fling = (b: Jumper, n: number) => {
  b.rail = { on: 'flung', n, t: 0 };
  b.ground = b.climb = b.crouch = false;
};
/** Their parachute again, as they are high enough. */
const glide = (b: Jumper, k: K.Control) => {
  b.air = opening(k.yaw);
  delete b.rail;
  b.jumping = true;
  b.ground = false;
};
const high = (w: World, b: Jumper) => !cast(w, b.x, b.y + 0.1, b.z, 0, -1, 0, DROP);
/** Whether pressing jump now would open their parachute. */
export const canOpen = (w: World, b: Jumper) =>
  (b.rail?.on === 'flung' || b.rail?.on === 'shot') &&
  b.rail.t > 8 &&
  !b.wings &&
  !b.jets &&
  !b.glide &&
  !b.swim &&
  high(w, b);

/** Whether the great wave has come up to `up` metres over their feet, and so has them instead. */
function under(w: World, b: Jumper, up: number) {
  const s = b.tide && seaAt(w, b.x, b.z, b.tide);
  return !!s && s.y > b.y + up;
}

function zip(w: World, q: Zip, b: Jumper, m: P.Weapon, k: K.Control, r: Rail & { on: 'zip' }) {
  const press = pressed(b, k);
  const l = stretchAt(q, r.u);
  const climb = climbAt(q, r.u) / l;
  const v = lim(
    r.v + (SHOVE - SLOPE * climb - DRAG * r.v * r.v) * TICK,
    SLOW,
    Math.min(FAST, sq(OFF * OFF + 2 * BRAKES * Math.max(0, 1 - r.u) * l)),
  );
  const u = r.u + (v * TICK) / l;
  hangAt(q, Math.min(1, u), b);
  b.vx = (q.dx * v * q.l) / l;
  b.vy = v * climb;
  b.vz = (q.dz * v * q.l) / l;
  b.ground = b.climb = b.crouch = b.wade = false;
  if (u >= 1) {
    // Onto their feet and running.
    delete b.rail;
    b.vy = 0;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  } else if (under(w, b, 1)) delete b.rail;
  else if (press && r.t > 10 && P.fits(w, b.x, b.y, b.z)) {
    fling(b, q.n);
    b.vy += 2.5;
  } else {
    const x = r.x * 0.87;
    const y = r.y * 0.87;
    const z = r.z * 0.87;
    b.x += x;
    b.y += y;
    b.z += z;
    b.rail = { on: 'zip', n: q.n, t: r.t + 1, u, v, x, y, z };
  }
  return P.trigger(m, k, STEADY);
}
/** Takes hold of the handle at the top of a line, if they are at one. */
function grab(all: Rides, b: Jumper): (Rail & { on: 'zip' }) | null {
  if (b.by?.busy) return null;
  for (const q of all.zips) {
    const up = b.y - (q.y0 - ENDS);
    if (up < -0.8 || up > 1.6 || !near(b, q.x0, q.z0, GRAB)) continue;
    const u = Math.max(0, ((b.x - q.x0) * q.dx + (b.z - q.z0) * q.dz) / q.l);
    const x = b.x;
    const y = b.y;
    const z = b.z;
    hangAt(q, u, b);
    const r = {
      on: 'zip',
      n: q.n,
      t: 0,
      u,
      v: lim(b.vx * q.dx + b.vz * q.dz, 3, 8),
      x: x - b.x,
      y: y - b.y,
      z: z - b.z,
    } as const;
    delete b.glide;
    delete b.line;
    return r;
  }
  return null;
}

function car(all: Rides, b: Jumper, m: P.Weapon, k: K.Control, r: Rail & { on: 'car' }, now: number) {
  const press = pressed(b, k);
  const line = all.cables[r.n];
  carAt(line, r.c, now, at);
  let { side, fwd } = k;
  const len = sq(side * side + fwd * fwd);
  if (len > 1) {
    side /= len;
    fwd /= len;
  }
  b.crouch = !!(k.b & K.CROUCH);
  // Which way they mean to walk, turned into the car's own ahead and right.
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const speed = (b.crouch ? G.CROUCH : G.RUN) * (b.pace ?? 1);
  const wx = (c * side - s * fwd) * speed;
  const wz = (-s * side - c * fwd) * speed;
  const ef = wx * at.dx + wz * at.dz - r.vf;
  const eg = wz * at.dx - wx * at.dz - r.vg;
  const e = sq(ef * ef + eg * eg);
  const a = Math.min(1, (G.GROUND_ACCEL * TICK) / (e || 1));
  let vf = r.vf + ef * a;
  let vg = r.vg + eg * a;
  let f = r.f + vf * TICK;
  let g = r.g + vg * TICK;
  if (f > CAR.l || f < -CAR.l) {
    f = lim(f, -CAR.l, CAR.l);
    vf = 0;
  }
  // Its gates are open on both sides of it, and its sides are not.
  const out = at.open && f < GATE - 0.15 && f > 0.15 - GATE;
  if (!out && (g > CAR.w || g < -CAR.w)) {
    g = lim(g, -CAR.w, CAR.w);
    vg = 0;
  }
  b.x = at.x + at.dx * f - at.dz * g;
  b.y = at.y;
  b.z = at.z + at.dz * f + at.dx * g;
  b.vx = at.dx * vf - at.dz * vg;
  b.vz = at.dz * vf + at.dx * vg;
  b.vy = 0;
  b.ground = true;
  b.climb = b.wade = false;
  const ball = P.trigger(m, k, b);
  if (press) {
    // Over the side the way they look, with the car's own speed.
    b.vx = at.dx * at.v - s * 5;
    b.vz = at.dz * at.v - c * 5;
    b.vy = 6.2;
    fling(b, -1);
  } else if (out && (g > CAR.w + 0.32 || g < -CAR.w - 0.32)) delete b.rail;
  else b.rail = { on: 'car', n: r.n, t: r.t + 1, c: r.c, f, g, vf, vg };
  return ball;
}
/** Whichever car they are standing in, or have dropped into. */
function aboard(all: Rides, b: Jumper, now: number): (Rail & { on: 'car' }) | null {
  if (b.by?.busy) return null;
  for (let n = 0; n < all.cables.length; n++) {
    for (const c of SIDES) {
      const line = all.cables[n];
      if (b.x < line.x0 || b.x > line.x1 || b.z < line.z0 || b.z > line.z1) break;
      carAt(line, c, now, at);
      const x = b.x - at.x;
      const z = b.z - at.z;
      const f = x * at.dx + z * at.dz;
      const g = z * at.dx - x * at.dz;
      if (f < -CAR.l || f > CAR.l || g < -CAR.w || g > CAR.w || b.y < at.y - 0.6 || b.y > at.y + 1.1 || b.vy > 3)
        continue;
      // Shut gates keep out whoever only stands beside it.
      if (at.at >= 0 && !at.open && (g > CAR.w - 0.25 || g < 0.25 - CAR.w)) continue;
      delete b.glide;
      delete b.line;
      return { on: 'car', n, t: 0, c, f, g, vf: b.vx * at.dx + b.vz * at.dz, vg: b.vz * at.dx - b.vx * at.dz };
    }
  }
  return null;
}

/** Ticks to reach the back of the barrel, and to be up at its mouth. */
const IN = 18;
const UP = LOADED + 16;
/** Where the feet belonging to someone's eyes are, `t` ticks after they got into a cannon at x, y, z. */
export function inBarrel(c: Cannon, x: number, y: number, z: number, t: number, out: Point) {
  barrelAt(c, t, way);
  const e = ease(t / IN);
  const s = -1.5 + (SNOUT + 1.5) * ease((t - IN * 0.7) / (UP - IN * 0.7));
  // Ducking in at the back, and out again where the barrel ends.
  out.x = x + (c.pivot.x + way.x * s - x) * e;
  out.y = y + (c.pivot.y + way.y * s - G.EYE - y) * e;
  out.z = z + (c.pivot.z + way.z * s - z) * e;
}
function barrel(c: Cannon, b: Jumper, m: P.Weapon, k: K.Control, r: Rail & { on: 'barrel' }) {
  const press = pressed(b, k);
  const t = r.t + 1;
  b.vx = b.vy = b.vz = 0;
  b.ground = b.climb = b.crouch = b.wade = false;
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  if (press && t > IN && t < BANG - 20) {
    // Out again the way they came, and clear of the steps.
    b.x = c.at.x - c.f.x * 0.3;
    b.y = c.at.y + 0.1;
    b.z = c.at.z - c.f.z * 0.3;
    fling(b, c.n);
    b.vx = -c.f.x * 6;
    b.vz = -c.f.z * 6;
    b.vy = 6;
  } else if (t >= BANG) {
    b.x = c.from.x;
    b.y = c.from.y;
    b.z = c.from.z;
    b.vx = c.v.x;
    b.vy = c.v.y;
    b.vz = c.v.z;
    b.rail = { on: 'shot', n: c.n, t: 0 };
  } else {
    inBarrel(c, r.x, r.y, r.z, t, b);
    b.rail = { ...r, t };
  }
  return false;
}
/** Ticks for which a shot goes through whatever is there: only the cannon is. */
const CLEAR = 9;
function shot(w: World, b: Jumper, m: P.Weapon, k: K.Control, r: Rail) {
  const press = pressed(b, k);
  const t = r.t + 1;
  if (press && canOpen(w, b)) {
    glide(b, k);
    return false;
  }
  b.vy -= PULL * TICK;
  if (t < CLEAR) {
    b.x += b.vx * TICK;
    b.y += b.vy * TICK;
    b.z += b.vz * TICK;
    b.ground = false;
  } else {
    P.carried(w, b);
  }
  if (b.ground || b.wade || under(w, b, 0.5) || t > 60 * 40) {
    // Down in a puff, rolling to a stop.
    const v = sq(b.vx * b.vx + b.vz * b.vz);
    if (v > ROLL) {
      b.vx *= ROLL / v;
      b.vz *= ROLL / v;
    }
    delete b.rail;
  } else {
    b.rail = { on: 'shot', n: r.n, t };
  }
  return P.trigger(m, k, STEADY);
}

/** Round the foot of a pylon, which isn't in the world as where it stands follows from everything that is. */
function round(all: Rides, b: Jumper) {
  for (const c of all.cables) {
    for (const p of c.pylons) {
      const x = b.x - p.x;
      const z = b.z - p.z;
      const r = MAST + G.HALF;
      const d = x * x + z * z;
      if (d > r * r || b.y > p.y + CAR.rope || b.y < p.foot - 1) continue;
      const l = sq(d) || 1;
      b.x = p.x + ((d ? x : 1) / l) * r;
      b.z = p.z + (z / l) * r;
    }
  }
}
/** Thrown off a mushroom they stand on, or have just come down on. */
function bounce(all: Rides, b: Jumper, k: K.Control) {
  if (b.ground) {
    for (const q of all.bounces) {
      const up = b.y - q.y;
      if (up < -0.75 || up > 0.4 || !near(b, q.x, q.z, CAP)) continue;
      fling(b, q.n);
      b.vy = sq(2 * G.GRAVITY * q.up * (k.b & K.JUMP ? 1.5 : 1));
      return;
    }
  }
}
/** Borne up by a geyser while they are in its column, and thrown on past its top. */
function spout(all: Rides, b: Jumper, now: number) {
  for (const g of all.geysers) {
    if (
      b.y < g.y - 1 ||
      b.y > g.y + g.h ||
      !near(b, g.x, g.z, SPOUT) ||
      gushAt(g, now, gush).up <= 0 ||
      b.y > g.y + g.h * gush.up
    )
      continue;
    if (b.rail?.on !== 'flung') fling(b, g.n);
    b.ground = b.climb = false;
    delete b.glide;
    b.vy += (g.v - b.vy) * 9 * TICK + G.GRAVITY * TICK;
    // It holds on to them a little.
    b.vx += (g.x - b.x) * 5 * TICK;
    b.vz += (g.z - b.z) * 5 * TICK;
  }
}

/**
 * On a zip line or in a cable car, in a cannon or shot out of one. What only throws them leaves the rest to whatever
 * else has them, and is null.
 */
export const ridden: Way = (w, b, m, k, tick) => {
  const all = ridesOf(w);
  if (all.none) return null;
  const now = tick ?? (b.by ? b.by.t + 1 : undefined);
  if (now !== undefined && timed(all, b)) b.by = { ...b.by, t: now };
  else delete b.by;
  let r = b.rail;
  if (r?.on === 'flung') {
    if ((r.t > AGAIN && (b.ground || b.climb || b.wade)) || b.swim) {
      delete b.rail;
      r = undefined;
    } else if (k.b & K.JUMP && !b.jumping && canOpen(w, b)) {
      glide(b, k);
      P.trigger(m, { ...k, b: k.b & ~K.FIRE }, b);
      return false;
    } else {
      b.rail = { ...r, t: r.t + 1 };
    }
  }
  if (r && r.on !== 'flung') {
    if (r.on === 'car') {
      if (now !== undefined && all.cables[r.n]) return car(all, b, m, k, r, now);
    } else if (r.on === 'zip') {
      const q = all.zips.find(z => z.n === r.n);
      if (q) return zip(w, q, b, m, k, r);
    } else {
      const c = all.cannons.find(c => c.n === r.n);
      if (c && r.on === 'barrel') return barrel(c, b, m, k, r);
      if (c) return shot(w, b, m, k, r);
    }
    delete b.rail;
    return null;
  }
  round(all, b);
  bounce(all, b, k);
  if (now !== undefined) spout(all, b, now);
  if (b.rail && b.rail.t < AGAIN) return null;
  const line = grab(all, b);
  if (line)
    return zip(
      w,
      all.zips.find(z => z.n === line.n)!,
      b,
      m,
      k,
      line,
    );
  const lift = now === undefined ? null : aboard(all, b, now);
  return lift ? car(all, b, m, k, lift, now!) : null;
};
