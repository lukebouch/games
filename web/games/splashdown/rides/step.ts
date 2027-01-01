// Being carried along by the island's rides and thrown by them, a tick at a time. The server and browsers both run it.
import { CROUCH as CROUCHING, FIRE, JUMP, USE, ZOOM, type Control } from '../fight/messages.ts';
import { carried, fits, newBody, trigger, unstick, type Body, type Weapon } from '../fight/guns.ts';
import { CROUCH, EYE, GRAVITY, GROUND_ACCEL, HALF, RUN } from '../fight/numbers.ts';
import { cast, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { opening } from '../canopy.ts';
import { carryOn, type Flight } from '../events/midway.ts';
import { ease, limit } from '../exact.ts';
import type { Jumper, Way } from '../jumper.ts';
import { seaAt } from '../sea/surface.ts';
import type { Aboard } from '../balloons/step.ts';
import { CAR, MAST, carAt, newCar, type Point } from './cable.ts';
import { GATE } from './hull.ts';
import {
  BANG,
  CAP,
  ENDS,
  LOADED,
  PULL,
  SNOUT,
  SPOUT,
  barrelAt,
  climbAt,
  gushAt,
  hangAt,
  ridesOf,
  stretchAt,
  type Cannon,
  type Rides,
  type Zip,
} from './lines.ts';

/**
 * What has them. `n` is its place among the world's marks, or for a cable car its line's among them, and `t` how many
 * ticks it has had them.
 */
export type Rail =
  | Flight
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

type OnZip = Rail & { on: 'zip' };
type InCar = Rail & { on: 'car' };

const sq = Math.sqrt;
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
const RUNNING = 6;
/** How near the handle takes them, in metres. */
const GRAB = 0.85;
/** How far there must be to fall for a parachute to be worth opening. */
const DROP = 13;
/** Ticks after letting go of anything before it can have them again. */
const AGAIN = 34;
/** The speed anyone lands at out of a cannon, whatever they came down at. */
const ROLL = 3;
/** Ticks that a shot may be in the air for, at the most. */
const LONGEST = 60 * 40;
/** How anyone being carried holds a gun: as if they were walking. */
const STEADY: Body = { ...newBody(0, 0, 0), ground: true, vx: 2 };
const SIDES = [0, 1] as const;
// Filled in again each time, as nothing here lasts longer than one control.
const car = newCar();
const gush = { warn: 0, up: 0, since: 0 };
const aim: Point = { x: 0, y: 0, z: 0 };

const near = (body: Jumper, x: number, z: number, r: number) =>
  (body.x - x) * (body.x - x) + (body.z - z) * (body.z - z) < r * r;
/** Whether they are by something that goes by the clock, or that others may be on. */
const timed = (all: Rides, body: Jumper) =>
  body.rail?.on === 'car' ||
  all.zips.some(q => near(body, q.x0, q.z0, 8) && body.y > q.y0 - 8) ||
  all.geysers.some(g => near(body, g.x, g.z, 12)) ||
  all.cables.some(c => c.stops.some(stop => near(body, stop.x, stop.z, 18)));
/** Whether jump was pressed just now, for a way of moving that reads it itself. */
function pressed(body: Jumper, control: Control) {
  const was = body.jumping;
  const now = !!(control.b & JUMP);
  if (now) body.jumping = true;
  else delete body.jumping;
  return now && !was;
}
const fling = (body: Jumper, n: number) => {
  body.rail = { on: 'flung', n, t: 0 };
  body.ground = body.climb = body.crouch = false;
};
/** Their parachute again, as they are high enough. */
const glide = (body: Jumper, control: Control) => {
  body.air = opening(control.yaw);
  delete body.rail;
  body.jumping = true;
  body.ground = false;
};
/** Whether pressing jump now would open their parachute. */
export const canOpen = (w: World, body: Jumper) =>
  (body.rail?.on === 'flung' || body.rail?.on === 'shot') &&
  body.rail.t > 8 &&
  !body.wings &&
  !body.jets &&
  !body.glide &&
  !body.swim &&
  !cast(w, body.x, body.y + 0.1, body.z, 0, -1, 0, DROP);
/** Whether the great wave has come up to `up` metres over their feet, and so has them instead. */
function under(w: World, body: Jumper, up: number) {
  const sea = body.tide && seaAt(w, body.x, body.z, body.tide);
  return !!sea && sea.y > body.y + up;
}

// ---- Zip lines
function alongZip(w: World, q: Zip, body: Jumper, gun: Weapon, control: Control, rail: OnZip) {
  const press = pressed(body, control);
  const stretch = stretchAt(q, rail.u);
  const climb = climbAt(q, rail.u) / stretch;
  const v = limit(
    rail.v + (SHOVE - SLOPE * climb - DRAG * rail.v * rail.v) * TICK,
    SLOW,
    Math.min(FAST, sq(RUNNING * RUNNING + 2 * BRAKES * Math.max(0, 1 - rail.u) * stretch)),
  );
  const u = rail.u + (v * TICK) / stretch;
  hangAt(q, Math.min(1, u), body);
  body.vx = (q.dx * v * q.l) / stretch;
  body.vy = v * climb;
  body.vz = (q.dz * v * q.l) / stretch;
  body.ground = body.climb = body.crouch = body.wade = false;
  if (u >= 1) {
    // Onto their feet and running.
    delete body.rail;
    body.vy = 0;
    if (!fits(w, body.x, body.y, body.z)) unstick(w, body);
  } else if (under(w, body, 1)) {
    delete body.rail;
  } else if (press && rail.t > 10 && fits(w, body.x, body.y, body.z)) {
    fling(body, q.n);
    body.vy += 2.5;
  } else {
    // Swinging in under the cable from where they took hold.
    const x = rail.x * 0.87;
    const y = rail.y * 0.87;
    const z = rail.z * 0.87;
    body.x += x;
    body.y += y;
    body.z += z;
    body.rail = { on: 'zip', n: q.n, t: rail.t + 1, u, v, x, y, z };
  }
  return trigger(gun, control, STEADY);
}
/** Takes hold of the handle at the top of a line, if they are at one. */
function grab(all: Rides, body: Jumper): { zip: Zip; rail: OnZip } | null {
  if (body.by?.busy) return null;
  const zip = all.zips.find(q => {
    const up = body.y - (q.y0 - ENDS);
    return !(up < -0.8 || up > 1.6) && near(body, q.x0, q.z0, GRAB);
  });
  if (!zip) return null;
  const { x, y, z } = body;
  const u = Math.max(0, ((x - zip.x0) * zip.dx + (z - zip.z0) * zip.dz) / zip.l);
  const v = limit(body.vx * zip.dx + body.vz * zip.dz, 3, 8);
  hangAt(zip, u, body);
  delete body.glide;
  delete body.line;
  return { zip, rail: { on: 'zip', n: zip.n, t: 0, u, v, x: x - body.x, y: y - body.y, z: z - body.z } };
}

// ---- Cable cars
/** Walking about in a car, and out of its gates or over its side. */
function inCar(all: Rides, body: Jumper, gun: Weapon, control: Control, rail: InCar, now: number) {
  const press = pressed(body, control);
  carAt(all.cables[rail.n], rail.c, now, car);
  let { side, fwd } = control;
  const len = sq(side * side + fwd * fwd);
  if (len > 1) {
    side /= len;
    fwd /= len;
  }
  body.crouch = !!(control.b & CROUCHING);
  // Which way they mean to walk, turned into the car's own ahead and right.
  const sin = Math.sin(control.yaw);
  const cos = Math.cos(control.yaw);
  const speed = (body.crouch ? CROUCH : RUN) * (body.pace ?? 1);
  const wantX = (cos * side - sin * fwd) * speed;
  const wantZ = (-sin * side - cos * fwd) * speed;
  const moreAhead = wantX * car.dx + wantZ * car.dz - rail.vf;
  const moreRight = wantZ * car.dx - wantX * car.dz - rail.vg;
  const more = sq(moreAhead * moreAhead + moreRight * moreRight);
  const share = Math.min(1, (GROUND_ACCEL * TICK) / (more || 1));
  let vf = rail.vf + moreAhead * share;
  let vg = rail.vg + moreRight * share;
  let f = rail.f + vf * TICK;
  let g = rail.g + vg * TICK;
  if (f > CAR.l || f < -CAR.l) {
    f = limit(f, -CAR.l, CAR.l);
    vf = 0;
  }
  // Its gates are open on both sides of it, and its sides are not.
  const atGate = car.open && f < GATE - 0.15 && f > 0.15 - GATE;
  if (!atGate && (g > CAR.w || g < -CAR.w)) {
    g = limit(g, -CAR.w, CAR.w);
    vg = 0;
  }
  body.x = car.x + car.dx * f - car.dz * g;
  body.y = car.y;
  body.z = car.z + car.dz * f + car.dx * g;
  body.vx = car.dx * vf - car.dz * vg;
  body.vz = car.dz * vf + car.dx * vg;
  body.vy = 0;
  body.ground = true;
  body.climb = body.wade = false;
  const ball = trigger(gun, control, body);
  if (press) {
    // Over the side the way they look, with the car's own speed.
    body.vx = car.dx * car.v - sin * 5;
    body.vz = car.dz * car.v - cos * 5;
    body.vy = 6.2;
    fling(body, -1);
  } else if (atGate && (g > CAR.w + 0.32 || g < -CAR.w - 0.32)) {
    delete body.rail;
  } else {
    body.rail = { on: 'car', n: rail.n, t: rail.t + 1, c: rail.c, f, g, vf, vg };
  }
  return ball;
}
/** Whichever car they are standing in, or have dropped into. */
function boarded(all: Rides, body: Jumper, now: number): InCar | null {
  if (body.by?.busy) return null;
  for (const [n, line] of all.cables.entries()) {
    if (body.x < line.x0 || body.x > line.x1 || body.z < line.z0 || body.z > line.z1) continue;
    for (const c of SIDES) {
      carAt(line, c, now, car);
      const x = body.x - car.x;
      const z = body.z - car.z;
      const f = x * car.dx + z * car.dz;
      const g = z * car.dx - x * car.dz;
      const inside = !(f < -CAR.l || f > CAR.l || g < -CAR.w || g > CAR.w);
      const onFloor = !(body.y < car.y - 0.6 || body.y > car.y + 1.1 || body.vy > 3);
      if (!inside || !onFloor) continue;
      // Shut gates keep out whoever only stands beside it.
      const atSide = g > CAR.w - 0.25 || g < 0.25 - CAR.w;
      if (car.at >= 0 && !car.open && atSide) continue;
      delete body.glide;
      delete body.line;
      const vf = body.vx * car.dx + body.vz * car.dz;
      const vg = body.vz * car.dx - body.vx * car.dz;
      return { on: 'car', n, t: 0, c, f, g, vf, vg };
    }
  }
  return null;
}
/** Round the foot of a pylon, which isn't in the world as where it stands follows from everything that is. */
function roundPylons(all: Rides, body: Jumper) {
  for (const c of all.cables) {
    for (const p of c.pylons) {
      const x = body.x - p.x;
      const z = body.z - p.z;
      const r = MAST + HALF;
      const d = x * x + z * z;
      if (d > r * r || body.y > p.y + CAR.rope || body.y < p.foot - 1) continue;
      const l = sq(d) || 1;
      body.x = p.x + ((d ? x : 1) / l) * r;
      body.z = p.z + (z / l) * r;
    }
  }
}

// ---- Cannons
/** Ticks to reach the back of the barrel, and to be up at its mouth. */
const IN = 18;
const UP = LOADED + 16;
/** Ticks before the bang from which it is too late to climb out. */
const TOO_LATE = 20;
/** Ticks for which a shot goes through whatever is there: only the cannon is. */
const CLEAR = 9;
/** Where the feet belonging to someone's eyes are, `t` ticks after they got into a cannon at x, y, z. */
function inBarrel(c: Cannon, { x, y, z }: Point, t: number, out: Point) {
  barrelAt(c, t, aim);
  const e = ease(t / IN);
  const up = -1.5 + (SNOUT + 1.5) * ease((t - IN * 0.7) / (UP - IN * 0.7));
  // Ducking in at the back, and out again where the barrel ends.
  out.x = x + (c.pivot.x + aim.x * up - x) * e;
  out.y = y + (c.pivot.y + aim.y * up - EYE - y) * e;
  out.z = z + (c.pivot.z + aim.z * up - z) * e;
}
function waitInBarrel(c: Cannon, body: Jumper, gun: Weapon, control: Control, rail: Rail & { on: 'barrel' }) {
  const press = pressed(body, control);
  const t = rail.t + 1;
  body.vx = body.vy = body.vz = 0;
  body.ground = body.climb = body.crouch = body.wade = false;
  trigger(gun, { ...control, b: control.b & ~(FIRE | USE | ZOOM) }, body);
  if (press && t > IN && t < BANG - TOO_LATE) {
    // Out again the way they came, and clear of the steps.
    body.x = c.at.x - c.f.x * 0.3;
    body.y = c.at.y + 0.1;
    body.z = c.at.z - c.f.z * 0.3;
    fling(body, c.n);
    body.vx = -c.f.x * 6;
    body.vz = -c.f.z * 6;
    body.vy = 6;
  } else if (t >= BANG) {
    body.x = c.from.x;
    body.y = c.from.y;
    body.z = c.from.z;
    body.vx = c.v.x;
    body.vy = c.v.y;
    body.vz = c.v.z;
    body.rail = { on: 'shot', n: c.n, t: 0 };
  } else {
    inBarrel(c, rail, t, body);
    body.rail = { ...rail, t };
  }
  return false;
}
function fly(w: World, body: Jumper, gun: Weapon, control: Control, rail: Rail) {
  const press = pressed(body, control);
  const t = rail.t + 1;
  if (press && canOpen(w, body)) {
    glide(body, control);
    return false;
  }
  body.vy -= PULL * TICK;
  if (t < CLEAR) {
    body.x += body.vx * TICK;
    body.y += body.vy * TICK;
    body.z += body.vz * TICK;
    body.ground = false;
  } else {
    carried(w, body);
  }
  if (body.ground || body.wade || under(w, body, 0.5) || t > LONGEST) {
    // Down in a puff, rolling to a stop.
    const v = sq(body.vx * body.vx + body.vz * body.vz);
    if (v > ROLL) {
      body.vx *= ROLL / v;
      body.vz *= ROLL / v;
    }
    delete body.rail;
  } else {
    body.rail = { on: 'shot', n: rail.n, t };
  }
  return trigger(gun, control, STEADY);
}

// ---- What throws people up
/** Thrown off a mushroom they stand on, or have just come down on. */
function bounce(all: Rides, body: Jumper, control: Control) {
  if (!body.ground) return;
  const q = all.bounces.find(q => {
    const up = body.y - q.y;
    return !(up < -0.75 || up > 0.4) && near(body, q.x, q.z, CAP);
  });
  if (!q) return;
  fling(body, q.n);
  body.vy = sq(2 * GRAVITY * q.up * (control.b & JUMP ? 1.5 : 1));
}
/** Borne up by a geyser while they are in its column, and thrown on past its top. */
function spout(all: Rides, body: Jumper, now: number) {
  for (const g of all.geysers) {
    if (body.y < g.y - 1 || body.y > g.y + g.h || !near(body, g.x, g.z, SPOUT)) continue;
    if (gushAt(g, now, gush).up <= 0 || body.y > g.y + g.h * gush.up) continue;
    if (body.rail?.on !== 'flung') fling(body, g.n);
    body.ground = body.climb = false;
    delete body.glide;
    body.vy += (g.v - body.vy) * 9 * TICK + GRAVITY * TICK;
    // It holds on to them a little.
    body.vx += (g.x - body.x) * 5 * TICK;
    body.vz += (g.z - body.z) * 5 * TICK;
  }
}

/**
 * On a zip line or in a cable car, in a cannon or shot out of one. What only throws them leaves the rest to whatever
 * else has them, and is null.
 */
export const ridden: Way = (w, body, gun, control, tick) => {
  const all = ridesOf(w);
  if (all.none) return null;
  const now = tick ?? (body.by ? body.by.t + 1 : undefined);
  if (now !== undefined && timed(all, body)) body.by = { ...body.by, t: now };
  else delete body.by;
  if (body.rail && body.rail.on !== 'flung') {
    const ball = carriedOn(w, all, body, gun, control, now);
    if (ball === null) delete body.rail;
    return ball;
  }
  if (body.rail && thrown(w, body, control)) {
    trigger(gun, { ...control, b: control.b & ~FIRE }, body);
    return false;
  }
  roundPylons(all, body);
  bounce(all, body, control);
  if (now !== undefined) spout(all, body, now);
  if (body.rail && body.rail.t < AGAIN) return null;
  const hold = grab(all, body);
  if (hold) return alongZip(w, hold.zip, body, gun, control, hold.rail);
  const lift = now === undefined ? null : boarded(all, body, now);
  return lift && inCar(all, body, gun, control, lift, now!);
};
/** One more control of what already has them, or null if there is no such ride. */
function carriedOn(w: World, all: Rides, body: Jumper, gun: Weapon, control: Control, now?: number) {
  const rail = body.rail!;
  if (rail.on === 'fair') {
    carryOn(body, rail, now);
    if (pressed(body, control)) {
      if (!cast(w, body.x, body.y + 0.1, body.z, 0, -1, 0, DROP)) glide(body, control);
      else fling(body, -1);
      body.vy = 3;
    }
    return trigger(gun, control, STEADY);
  }
  if (rail.on === 'car') {
    return now !== undefined && all.cables[rail.n] ? inCar(all, body, gun, control, rail, now) : null;
  }
  if (rail.on === 'zip') {
    const q = all.zips.find(z => z.n === rail.n);
    return q ? alongZip(w, q, body, gun, control, rail) : null;
  }
  const c = all.cannons.find(c => c.n === rail.n);
  if (!c) return null;
  return rail.on === 'barrel' ? waitInBarrel(c, body, gun, control, rail) : fly(w, body, gun, control, rail);
}
/** Still in the air from being thrown, or down again. True if they have just opened their parachute instead. */
function thrown(w: World, body: Jumper, control: Control) {
  const rail = body.rail!;
  const down = rail.t > AGAIN && (body.ground || body.climb || body.wade);
  if (down || body.swim) {
    delete body.rail;
  } else if (control.b & JUMP && !body.jumping && canOpen(w, body)) {
    glide(body, control);
    return true;
  } else {
    body.rail = { ...rail, t: rail.t + 1 };
  }
  return false;
}
