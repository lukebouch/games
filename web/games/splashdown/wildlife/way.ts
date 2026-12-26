// What each animal is doing, as a short list of numbers the server sends once, when it changes: the act, the tick it
// starts on, then where from and where to.
// From that, both sides work out where it is at any tick. The server goes by it for what paint hits, and browsers for
// what they draw.
import { TICK } from '../../../shared/protocol.ts';
import { cellAt, restAt, type Land, type Needs } from './land.ts';

/**
 * Acts, and what follows the tick, in tenths of a metre unless it says otherwise:
 * - CALM, GO, BOLT, CHARGE, SLEEP, DRINK, HIDE: a way over the ground, x and z for where it is and then each corner. It
 * walks, trots or runs it, and at the end grazes, looks about, lies down, drinks or is gone into its hole.
 * - LOOK, WARN, BALL: x, z and the way it faces, in hundredths of a radian. It stares, paws the ground at somebody, or
 * has rolled up.
 * - PERCH: x, z, y and the way it faces.
 * - LEAP: x and z, and each place it springs to in turn.
 * - FLY: x, z, y where it was, the same where it comes down, how many ticks it is up, how wide and how high it circles,
 * and which way it goes first in hundredths of a radian.
 * - SOAR: x, z, y of the middle it circled, the same of the one it circles now, and how wide.
 * - STAMP, HURL, SPOUT, YIELD, only the legends' (legend.ts): x, z and the way it faces, then for SPOUT how far it
 * reaches.
 * - SWARM: how many ticks it is out, then x, z, y of its perch, and of each corner on the way out of the cave.
 */
export const CALM = 0;
export const GO = 1;
export const BOLT = 2;
export const LOOK = 3;
export const WARN = 4;
export const CHARGE = 5;
export const SLEEP = 6;
export const DRINK = 7;
export const FLY = 8;
export const SOAR = 9;
export const LEAP = 10;
export const HIDE = 11;
export const PERCH = 12;
export const BALL = 13;
export const SWARM = 14;
export const STAMP = 15;
export const HURL = 16;
export const SPOUT = 17;
export const YIELD = 18;
/** Metres, seconds and the way to face over so far, as acts have them. */
export const dm = (metres: number) => Math.round(metres * 10);
export const ticks = (seconds: number) => Math.round(seconds / TICK);
export const yawTo = (dx: number, dz: number) => Math.round(Math.atan2(-dx, -dz) * 100);
/** It stands where it is, facing some way. */
const stands = (act: number) => act === LOOK || act === WARN || act === BALL || act >= STAMP;
export type Act = readonly number[];
/** How fast it goes at each of its paces, in metres a second. */
export type Paces = { walk: number; trot: number; run: number; charge?: number };
/**
 * Where it is and how it goes: `v` metres a second, `s` metres along its way, `off` how far off the ground it is, and
 * `rest` the seconds since it got there, below 0 while it is going. `dx`, `dz` is the way it faces.
 */
export type At = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  v: number;
  s: number;
  off: number;
  rest: number;
};
export const newAt = (): At => ({ x: 0, y: 0, z: 0, dx: 0, dz: -1, v: 0, s: 0, off: 0, rest: 0 });

/** Seconds to get up to speed, and as many to stop. */
const GATHER = 0.45;
/** Seconds one spring from ledge to ledge takes, and the stand before the next. */
export const SPRING = 0.62;
export const STAND = 0.2;
/**
 * How far an animal that flies leans out to circle in: seconds from the ground up to its full height and width, and
 * back down.
 */
const RISE = 3;
const FALL = 4;
/**
 * How fast a bird goes round, one that only soars, and how fast the middle of its round goes to somewhere new, in
 * metres a second.
 */
const WHEEL = 9;
const SAIL = 7;
const CROSS = 14;
/** Metres a second out of a cave. */
const POUR = 8;

const smooth = (u: number) => {
  if (u <= 0) return 0;
  return u >= 1 ? 1 : u * u * (3 - 2 * u);
};
export function paceOf(p: Paces, act: number): number {
  if (act === CHARGE) return p.charge ?? p.run;
  if (act === BOLT || act === HIDE) return p.run;
  return act === GO ? p.trot : p.walk;
}
/**
 * Metres along a way of `l` metres `t` seconds after setting off at `v`: it gathers speed, keeps it, and slows to a
 * stop.
 */
function along(l: number, v: number, t: number) {
  const up = Math.min(GATHER, l / v);
  const all = l / v + up;
  if (t <= 0) return 0;
  if (t >= all) return l;
  if (t < up) return (v * t * t) / (2 * up);
  if (t > all - up) return l - (v * (all - t) * (all - t)) / (2 * up);
  return v * (t - up / 2);
}
const length = (a: Act, from: number) => {
  let l = 0;
  for (let i = from; i + 3 < a.length; i += 2) l += Math.sqrt((a[i + 2] - a[i]) ** 2 + (a[i + 3] - a[i + 1]) ** 2);
  return l / 10;
};
/** Seconds until it has got where it is going. */
export function lasts(p: Paces, a: Act): number {
  const act = a[0];
  if (act === FLY) return a[8] * TICK;
  if (act === SWARM) return a[2] * TICK;
  if (act === LEAP) return ((a.length - 2) / 2 - 1) * (SPRING + STAND);
  if (stands(act) || act === PERCH || act === SOAR) return 0;
  const l = length(a, 2);
  const v = paceOf(p, act);
  return l ? l / v + Math.min(GATHER, l / v) : 0;
}

/** Where number `i` is at a tick. Birds of a flock each keep a place of their own in it by `i`. */
export function where(l: Land | null, n: Needs, p: Paces, a: Act, i: number, tick: number, o: At): At {
  const act = a[0];
  const t = (tick - a[1]) * TICK;
  o.v = 0;
  o.off = 0;
  o.s = 0;
  if (act === FLY) return flown(a, i, t, o);
  if (act === SOAR) return soared(a, i, tick, t, o);
  if (act === SWARM) return swarmed(a, i, t, o);
  if (act === LEAP) return sprung(l, n, a, t, o);
  if (act === PERCH) {
    o.x = a[2] / 10;
    o.z = a[3] / 10;
    o.y = a[4] / 10;
    facing(o, a[5]);
    o.rest = Math.max(0, t);
    return o;
  }
  if (stands(act)) {
    o.x = a[2] / 10;
    o.z = a[3] / 10;
    facing(o, a[4]);
    o.rest = Math.max(0, t);
  } else {
    gone(paceOf(p, act), a, t, o);
  }
  o.y = l ? restAt(l, n, o.x, o.z) : 0;
  return o;
}
/** How far along its way over the ground it is `t` seconds after setting off at `v`. */
function gone(v: number, a: Act, t: number, o: At) {
  const all = length(a, 2);
  const s = along(all, v, t);
  o.s = s;
  o.rest = all ? t - all / v - Math.min(GATHER, all / v) : Math.max(0, t);
  if (o.rest < 0 && t > 0) o.v = (along(all, v, t + 0.02) - s) / 0.02;
  let left = s * 10;
  o.x = a[2] / 10;
  o.z = a[3] / 10;
  for (let k = 2; k + 3 < a.length; k += 2) {
    const dx = a[k + 2] - a[k];
    const dz = a[k + 3] - a[k + 1];
    const d = Math.sqrt(dx * dx + dz * dz);
    if (!d) continue;
    o.dx = dx / d;
    o.dz = dz / d;
    if (left <= d || k + 5 >= a.length) {
      const f = Math.min(1, left / d);
      o.x = (a[k] + dx * f) / 10;
      o.z = (a[k + 1] + dz * f) / 10;
      return;
    }
    left -= d;
  }
}
function facing(o: At, hundredths: number) {
  o.dx = -Math.sin(hundredths / 100);
  o.dz = -Math.cos(hundredths / 100);
}

/**
 * Everything in the air is only drawn and shot at, never walked into, so a sine that comes out a hair apart on two
 * machines does no harm.
 */
function flown(a: Act, i: number, t: number, o: At): At {
  const all = a[8] * TICK;
  const wide = (a[9] / 10) * (0.8 + 0.1 * ((i * 7) % 5));
  const high = (a[10] / 10) * (0.86 + 0.07 * ((i * 3) % 5));
  const first = a[11] / 100 + (((i * 5) % 7) / 7 - 0.43) * 1.1;
  // Each goes a moment after the last, and comes down so too.
  const late = ((i * 4) % 7) * 0.09;
  t -= late;
  const spot = (t: number, o: At) => {
    const out = smooth(t / RISE) * smooth((all - late - t) / FALL);
    const on = smooth((t / all - 0.4) / 0.5);
    const up = smooth(t / (RISE * 0.8)) * smooth((all - late - t) / FALL);
    const turned = first + ((t * WHEEL) / wide) * (a[11] & 1 ? 1 : -1);
    o.x = (a[2] + (a[5] - a[2]) * on) / 10 - Math.sin(turned) * wide * out;
    o.z = (a[3] + (a[6] - a[3]) * on) / 10 - Math.cos(turned) * wide * out;
    o.y = (a[4] + (a[7] - a[4]) * smooth(t / all)) / 10 + high * up;
    o.off = Math.max(0, Math.min(1, Math.min(t, all - late - t) * 2.2));
  };
  if (t <= 0 || t >= all - late) {
    spot(t <= 0 ? 0 : all - late, o);
    o.off = 0;
    if (t <= 0) facing(o, a[11]);
    else ahead(o, spot, all - late - 0.6);
    o.rest = t <= 0 ? t - all : t - all + late;
    return o;
  }
  ahead(o, spot, Math.min(t, all - late - 0.2));
  spot(t, o);
  o.v = WHEEL;
  o.s = t * WHEEL;
  o.rest = t - all;
  return o;
}
const peek = newAt();
/** Turns it the way it is about to go. */
function ahead(o: At, spot: (t: number, o: At) => void, t: number) {
  spot(t + 0.1, peek);
  const x = peek.x;
  const z = peek.z;
  spot(t, peek);
  const dx = x - peek.x;
  const dz = z - peek.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 1e-4) {
    o.dx = dx / d;
    o.dz = dz / d;
  }
}
function soared(a: Act, i: number, tick: number, t: number, o: At): At {
  const dx = a[5] - a[2];
  const dz = a[6] - a[3];
  const far = Math.sqrt(dx * dx + dz * dz) / 10;
  const f = smooth((t * CROSS) / (far + 12));
  const wide = (a[8] / 10) * (0.7 + 0.15 * (i % 5));
  // By the clock and not since the act began, so that going on to circle somewhere else is never a jump.
  const turned = (tick * TICK * SAIL) / wide + i * 2.4;
  const s = Math.sin(turned);
  const c = Math.cos(turned);
  o.x = (a[2] + dx * f) / 10 + s * wide;
  o.z = (a[3] + dz * f) / 10 + c * wide;
  o.y = (a[4] + (a[7] - a[4]) * f) / 10 + (i % 3) * 3 + Math.sin(tick * TICK * 0.31 + i) * 2;
  o.dx = c;
  o.dz = -s;
  o.v = SAIL;
  o.s = tick * TICK * SAIL;
  o.off = 1;
  o.rest = 0;
  return o;
}
function swarmed(a: Act, i: number, t: number, o: At): At {
  const all = a[2] * TICK;
  t -= i * 0.07;
  const last = a.length - 3;
  let way = 0;
  for (let k = 3; k < last; k += 3)
    way += Math.sqrt((a[k + 3] - a[k]) ** 2 + (a[k + 4] - a[k + 1]) ** 2 + (a[k + 5] - a[k + 2]) ** 2) / 10;
  const spot = (t: number, o: At) => {
    // Out along the way, about over the mouth of the cave, and home by the way it came.
    const s = Math.min(way, Math.max(0, Math.min(t, all - t)) * POUR);
    const about = smooth((Math.min(t, all - t) * POUR - way) / 12);
    let left = s * 10;
    let k = 3;
    for (; k < last; k += 3) {
      const dx = a[k + 3] - a[k];
      const dz = a[k + 4] - a[k + 1];
      const dy = a[k + 5] - a[k + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (left <= d || k + 3 >= last) {
        const f = Math.min(1, left / d);
        o.x = (a[k] + dx * f) / 10;
        o.z = (a[k + 1] + dz * f) / 10;
        o.y = (a[k + 2] + dy * f) / 10;
        break;
      }
      left -= d;
    }
    const loose = smooth(Math.min(t, all - t) * 2);
    const wide = loose * (0.35 + 0.12 * (i % 4)) + about * (4 + ((i * 5) % 7));
    const turned = t * (3.1 - about * 1.7) + i * 1.7;
    o.x += Math.sin(turned) * wide;
    o.z += Math.cos(turned) * wide;
    o.y += Math.sin(t * 5 + i * 2.1) * 0.25 * loose + about * (2 + Math.sin(t * 1.3 + i) * 2.4);
  };
  const on = Math.max(0, Math.min(all, t));
  spot(on, o);
  ahead(o, spot, Math.min(on, all - 0.2));
  o.off = t <= 0 || t >= all ? 0 : 1;
  o.v = o.off * POUR;
  o.s = on * POUR;
  o.rest = t - all;
  return o;
}
function sprung(l: Land | null, n: Needs, a: Act, t: number, o: At): At {
  const each = SPRING + STAND;
  const hops = (a.length - 2) / 2 - 1;
  const k = Math.max(0, Math.min(hops - 1, Math.floor(t / each)));
  const u = Math.max(0, Math.min(1, (t - k * each) / SPRING));
  const j = 2 + k * 2;
  const x0 = a[j] / 10;
  const z0 = a[j + 1] / 10;
  const x1 = a[j + 2] / 10;
  const z1 = a[j + 3] / 10;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  const y0 = l ? l.y[Math.max(0, cellAt(l, x0, z0))] : 0;
  const y1 = l ? l.y[Math.max(0, cellAt(l, x1, z1))] : 0;
  const high = 0.7 + Math.max(0, y1 - y0) * 0.35;
  o.x = x0 + dx * u;
  o.z = z0 + dz * u;
  o.y = y0 + (y1 - y0) * u + 4 * high * u * (1 - u);
  o.dx = dx / d;
  o.dz = dz / d;
  o.off = u > 0 && u < 1 ? 4 * u * (1 - u) : 0;
  o.v = o.off ? d / SPRING : 0;
  o.s = (k + u) * d;
  o.rest = t - hops * each;
  return o;
}
