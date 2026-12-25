// How a small animal gets over the ground: led by its chest, its hips coming after as a trailer does, so that it turns
// as an animal turns, off the railway line while the train goes by, and through the air when it jumps.
import { angle, clamp } from '../../../kit/math.ts';
import { cast, type World } from '../../../engine/world.ts';
import type { Tide } from '../sea/surface.ts';
import { STEP, found, hatesWater, tread } from './ground.ts';
import { GROUND, aims, lies, type Moment, type Pal, type Spot } from './pal.ts';
import { LEAST, lineBy, type Line } from './train.ts';

/**
 * How fast it gathers speed and loses it, in metres a second each second, and how far its chest may turn from its hips,
 * in radians.
 */
const GATHERS = 15;
const SLOWS = 22;
const BENDS = 1;

// ---- On its feet
/** One step the way it wants to go, `vx` and `vz` in metres a second, as far as the ground lets it. */
export function walk(p: Pal, now: Moment, vx: number, vz: number) {
  const { world: w, dt, tide } = now;
  // Whatever it was about to do, it stays off the line while the train goes by, and jumps off if it is on it.
  const line = lineBy(w, p.x, p.y, p.z, now.tick);
  if (line) {
    if (line.out < line.keeps - LEAST - 0.1 && flees(w, p, line, tide)) return;
    const least = (line.keeps - line.out) * 2.2;
    const out = vx * line.nx + vz * line.nz;
    if (out < least) {
      vx += line.nx * (least - out);
      vz += line.nz * (least - out);
    }
  }
  steers(p, dt, vx, vz);
  if (p.speed > 0.01) {
    if (advances(w, p, dt, line, tide)) return;
  } else {
    const y = tread(w, p.kind, p.x, p.z, p.y, tide);
    if (!Number.isNaN(y)) stands(p, y);
  }
  trails(w, p, tide);
}
export const halts = (p: Pal, now: Moment) => walk(p, now, 0, 0);

/** Turns to the way it wants to go, and gathers speed or loses it. */
function steers(p: Pal, dt: number, vx: number, vz: number) {
  const wants = Math.sqrt(vx * vx + vz * vz);
  let speed = 0;
  if (wants > 0.05) {
    // Slow while it faces some other way, but never stopped: it walks round, on its own feet, to where it faces it.
    const off = angle(Math.atan2(-vx, -vz) - p.yaw);
    const side = Math.abs(off);
    const rate = 8.5 - 3.5 * Math.min(1, p.speed / p.kind.run);
    p.yaw += clamp(off, -rate * dt, rate * dt);
    if (side < 0.6) speed = wants;
    else if (side < 1.3) speed = Math.min(wants, 0.6 + wants * 0.45);
    else speed = Math.min(wants, 0.6);
  }
  p.speed += clamp(speed - p.speed, -SLOWS * dt, GATHERS * dt);
  const lie = lies(p);
  const bend = angle(p.yaw - lie);
  if (Math.abs(bend) > BENDS) p.yaw = lie + clamp(bend, -BENDS, BENDS);
}
/** Goes the way it faces, along whatever is in the way if not straight on. True if it has jumped off an edge instead. */
function advances(w: World, p: Pal, dt: number, line: Line | null, tide?: Tide): boolean {
  let dx = -Math.sin(p.yaw) * p.speed * dt;
  let dz = -Math.cos(p.yaw) * p.speed * dt;
  if (line) {
    const out = dx * line.nx + dz * line.nz;
    if (out < 0 && line.out + out < line.keeps - LEAST) {
      dx -= line.nx * out;
      dz -= line.nz * out;
    }
  }
  let hit = true;
  for (let i = 0; i < 3; i++) {
    const x = i < 2 ? dx : 0;
    const z = i === 1 ? 0 : dz;
    const y = tread(w, p.kind, p.x + x, p.z + z, p.y, tide);
    if (!(y - p.y <= STEP) || (found.swims && !p.swims && hatesWater(p))) continue;
    if (p.y - y > STEP) {
      leapTo(p, p.x + x * 5, y, p.z + z * 5);
      return true;
    }
    p.x += x;
    p.z += z;
    stands(p, y);
    hit = x !== dx || z !== dz;
    break;
  }
  if (hit) p.speed *= Math.exp(-dt * 6);
  return false;
}
/** Its feet are there now, in as much water as `tread` has just found. */
function stands(p: Pal, y: number) {
  p.y = y;
  p.wet = found.wet;
  p.swims = found.swims;
}
/** Its hips come after its chest, always as far off. */
function trails(w: World, p: Pal, tide?: Tide) {
  const { long } = p.kind;
  const dx = p.hx - p.x;
  const dz = p.hz - p.z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  p.hx = p.x + (dx / d) * long;
  p.hz = p.z + (dz / d) * long;
  // Whoever has walked it goes on to ask what its chest found, and not its hips.
  const { wet, swims } = found;
  const y = tread(w, p.kind, p.hx, p.hz, (p.y + p.hy) / 2, tide);
  found.wet = wet;
  found.swims = swims;
  p.hy = Number.isNaN(y) ? p.y : clamp(y, p.y - long * 1.4, p.y + long * 1.4);
}
/**
 * Off the line to whichever side it is nearer, or to the other, up onto a platform or down a bank. False where there is
 * nowhere to go, as on a bridge.
 */
function flees(w: World, p: Pal, { out, nx, nz, keeps }: Line, tide?: Tide): boolean {
  for (const d of [keeps + 0.2 - out, -keeps - 0.2 - out]) {
    const way = Math.sign(d);
    for (const up of [1, 0, -1.6, -3]) {
      const x = p.x + nx * d;
      const z = p.z + nz * d;
      const y = tread(w, p.kind, x, z, p.y + up, tide);
      if (
        Number.isNaN(y) ||
        (found.swims && hatesWater(p)) ||
        cast(w, p.x, Math.max(p.y, y) + 0.45, p.z, nx * way, 0, nz * way, Math.abs(d))
      )
        continue;
      leapTo(p, x, y, z);
      aims(p, x, z);
      return true;
    }
  }
  return false;
}

/**
 * Goes after `x`, `z` until it is `near` it, no faster than `most`, and stands there facing what it is to face. Its
 * `since` counts from when it does.
 */
export function goes(p: Pal, now: Moment, x: number, z: number, near: number, most: number) {
  const { dt } = now;
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > (p.speed > 0.1 || p.since === 0 ? near : near + 0.3)) {
    const speed = Math.min(most, 0.35 + (d - near) * 2.6);
    p.since = 0;
    walk(p, now, (dx / d) * speed, (dz / d) * speed);
    return;
  }
  if (p.faces) {
    const off = angle(Math.atan2(p.x - p.faceX, p.z - p.faceZ) - p.yaw);
    p.turning = Math.abs(off) > (p.turning ? 0.16 : 0.55);
    if (p.turning) {
      const a = p.yaw + off;
      walk(p, now, -Math.sin(a) * 0.5, -Math.cos(a) * 0.5);
      return;
    }
  }
  halts(p, now);
  // Its chest comes round to be in line with the rest of it again.
  p.yaw += angle(lies(p) - p.yaw) * Math.min(1, dt * 2);
  if (p.speed < 0.05) p.since += dt;
}
/** Goes on standing where it is, facing what it is to face. */
export const stays = (p: Pal, now: Moment) => goes(p, now, p.x, p.z, 0.5, 0);

// ---- Off its feet
/** Up and over to a place, to be on `to` there: GROUND, SHOULDER or ABOARD. */
export function leapTo(p: Pal, x: number, y: number, z: number, to = GROUND) {
  const d = Math.hypot(x - p.x, z - p.z);
  const rise = y - p.y;
  const flies = !!p.kind.flies;
  p.leap = {
    t: 0,
    long: flies
      ? Math.max(0.5, Math.hypot(d, rise) / 6.5)
      : clamp(0.26 + d * 0.075 + Math.abs(rise) * 0.07, 0.28, 0.85),
    up: flies ? 0.35 + d * 0.06 : 0.22 + Math.max(0, rise) * 0.28 + d * 0.05,
    x: p.x,
    y: p.y,
    z: p.z,
    tx: x,
    ty: y,
    tz: z,
    to,
  };
  p.place = GROUND;
  p.swims = false;
  p.wet = 0;
}
/**
 * Goes on with the jump it is in. `end` is where that comes down, for one that is after something that moves, and `yaw`
 * the way it faces on that. True until it is there.
 */
export function leaps(p: Pal, now: Moment, end: Spot | null, yaw: number): boolean {
  const { dt } = now;
  const { leap } = p;
  if (!leap) return false;
  if (end) {
    leap.tx = end.x;
    leap.ty = end.y;
    leap.tz = end.z;
  }
  leap.t += dt;
  const u = Math.min(1, leap.t / leap.long);
  const x = leap.x + (leap.tx - leap.x) * u;
  const z = leap.z + (leap.tz - leap.z) * u;
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 1e-3) p.yaw += angle(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, dt * 14);
  p.x = x;
  p.z = z;
  p.y = leap.y + (leap.ty - leap.y) * u + 4 * leap.up * u * (1 - u);
  const was = lies(p);
  const lie = was + angle(p.yaw - was) * Math.min(1, dt * 12);
  p.hx = x + Math.sin(lie) * p.kind.long;
  p.hz = z + Math.cos(lie) * p.kind.long;
  p.hy = p.y;
  p.speed = d / Math.max(dt, 1e-3);
  if (u < 1) return true;
  p.leap = null;
  p.place = leap.to;
  p.speed = Math.min(p.speed, p.kind.run * 0.6);
  if (leap.to === GROUND) {
    const y = tread(now.world, p.kind, p.x, p.z, p.y + 0.1, now.tide);
    if (!Number.isNaN(y)) p.y = p.hy = y;
    p.swims = found.swims;
    p.wet = found.wet;
  } else {
    p.yaw = yaw;
  }
  return false;
}
