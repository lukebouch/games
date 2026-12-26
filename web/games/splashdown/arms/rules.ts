// What is thrown or set down: how big each is, how long it lasts, and what it does to sight, paint and feet. The server
// and browsers both go by this, so neither has to tell the other.
import { TICK } from '../../../shared/protocol.ts';
import { EDGE, ticks } from '../../../engine/numbers.ts';
import { NADE_GRAVITY } from '../fight/numbers.ts';
import { eyeOf } from '../../../engine/body.ts';
import { type Body } from '../fight/guns.ts';
import { stepNade, type Nade } from '../fight/thrown.ts';
import { cast, overlaps, sees, waterAt, type World } from '../../../engine/world.ts';
import { SET_DOWN, THROWN, type Thing } from '../gear.ts';
import { clear } from '../toys/toy.ts';
import { BREEZE } from './guns.ts';

export const THINGS: readonly Thing[] = [...THROWN, ...SET_DOWN];
export const isThrown = (k: Thing) => (THROWN as readonly Thing[]).includes(k);
/**
 * Something of theirs that is out: whose, since which tick, where its foot is, the way whoever put it there was
 * looking, and how many hits it has taken, or people it has thrown.
 */
export type Prop = {
  id: number;
  kind: Thing;
  by: number;
  at: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  n: number;
};
/**
 * Something thrown that is still going, from where it left their hand on tick `at`. Everyone works out the rest of its
 * way.
 */
export type Tossed = {
  id: number;
  kind: Thing;
  by: number;
  at: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
};
/** As everyone is told of them: this many numbers each, in that order, a kind being its place in THINGS. */
export const PROP = 9;
export const TOSSED = 10;

/** Ticks from first landing to going off, or filling with air, and the most that anything is in the air. */
const FUSE = ticks(0.35);
const ALOFT = ticks(5);
/**
 * Smoke: how far it reaches to each side and up, how high its middle is, and how long it takes to come, how long it is
 * there and how long it takes to go.
 */
export const CLOUD = { wide: 4.7, tall: 3.1, up: 1.6, swell: 0.7, last: 15, thin: 2.5 };
/**
 * A duck: how many hits it takes before it goes down, how long it lasts otherwise, and half as wide and as tall as it
 * is to paint.
 */
export const DUCK = { hits: 5, last: 45, half: 0.55, tall: 1.5 };
/** A tent: across, along, up to where its walls lean in and up to its ridge, its doorway, and the hits it takes. */
export const TENT = { w: 2.8, d: 2.5, wall: 1.05, top: 2.2, door: 1.5, high: 1.75, hits: 14 };
/**
 * A sprinkler: how long it runs, how many hits it takes, how far out and up its nozzles are, how fast it turns, in
 * radians a second, and ticks between drops.
 */
export const SPRINKLER = { hits: 6, last: 14, half: 0.4, tall: 1.15, out: 0.62, up: 1, turn: 2.7, every: ticks(1 / 8) };
/** A bounce pad: half as wide, how fast up it throws people, in metres a second, and how many before it is worn out. */
export const PAD = { half: 0.8, up: 14, times: 16 };
/** How many of each kind of theirs anyone has out at once, oldest gone first. */
export const OUT = 3;
/** Seconds each lasts, for those that go by themselves. */
export const LASTS: Partial<Record<Thing, number>> = { smoke: CLOUD.last, duck: DUCK.last, sprinkler: SPRINKLER.last };
/** The hits each takes, for those that paint does something to. */
export const HITS: Partial<Record<Thing, number>> = { duck: DUCK.hits, tent: TENT.hits, sprinkler: SPRINKLER.hits };
/** A bush: how many ticks they must keep still to be one, and how near anyone has to come to see who it is. */
export const BUSH = { still: ticks(0.8), near: 4 };

export const ageOf = (p: { at: number }, tick: number) => (tick - p.at) * TICK;
/** A cloud as it is on a tick: its middle, which the breeze takes along, and how much of its full size it is. */
export function cloudAt(p: Prop, tick: number) {
  const t = ageOf(p, tick);
  const a = Math.max(0, Math.min(1, t / CLOUD.swell));
  const b = Math.max(0, Math.min(1, (CLOUD.last - t) / CLOUD.thin));
  return {
    x: p.x + BREEZE[0] * 0.5 * t,
    y: p.y + CLOUD.up,
    z: p.z + BREEZE[2] * 0.5 * t,
    k: Math.sqrt(a) * Math.sqrt(b),
  };
}
/**
 * Whether that much of the way from one place to another is through a cloud that nothing at the far end can be made
 * out.
 */
export function clouds(
  p: Prop,
  tick: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): boolean {
  const c = cloudAt(p, tick);
  const w = CLOUD.wide * c.k * 0.92;
  const h = CLOUD.tall * c.k * 0.92;
  if (c.k < 0.25) return false;
  // In units of its own size, so that it is a ball.
  const ox = (ax - c.x) / w;
  const oy = (ay - c.y) / h;
  const oz = (az - c.z) / w;
  const dx = (bx - ax) / w;
  const dy = (by - ay) / h;
  const dz = (bz - az) / w;
  const q = dx * dx + dy * dy + dz * dz;
  const m = ox * dx + oy * dy + oz * dz;
  const disc = m * m - q * (ox * ox + oy * oy + oz * oz - 1);
  if (disc <= 0 || !q) return false;
  const s = Math.sqrt(disc);
  const from = Math.max(0, (-m - s) / q);
  const to = Math.min(1, (-m + s) / q);
  return (to - from) * Math.hypot(bx - ax, by - ay, bz - az) > 1.4;
}
/**
 * Its cloth, as planes that face out of it, across, up and along: both walls, both sides of the roof, the end with the
 * doorway, and the other end.
 */
const LEAN = Math.hypot(TENT.top - TENT.wall, TENT.w / 2);
const RX = (TENT.top - TENT.wall) / LEAN;
const RY = TENT.w / 2 / LEAN;
const RD = (RX * TENT.w) / 2 + RY * TENT.wall;
const CLOTH = [
  [1, 0, 0, TENT.w / 2],
  [-1, 0, 0, TENT.w / 2],
  [RX, RY, 0, RD],
  [-RX, RY, 0, RD],
  [0, 0, 1, TENT.d / 2],
  [0, 0, -1, TENT.d / 2],
] as const;
const DOOR = 4;
/**
 * How far along the way from a place, 0 to 1, a tent's cloth is in it, going in or coming out, or null. Its doorway, at
 * the end nearest whoever set it down, has none.
 */
export function cloth(p: Prop, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
  const s = Math.sin(p.yaw);
  const c = Math.cos(p.yaw);
  const wx = ox - p.x;
  const wz = oz - p.z;
  const x = wx * c - wz * s;
  const y = oy - p.y;
  const z = wx * s + wz * c;
  const vx = dx * c - dz * s;
  const vz = dx * s + dz * c;
  let a = -Infinity;
  let e = Infinity;
  let into = -1;
  let out = -1;
  for (let i = 0; i < CLOTH.length; i++) {
    const [nx, ny, nz, d] = CLOTH[i];
    const off = nx * x + ny * y + nz * z - d;
    const v = nx * vx + ny * dy + nz * vz;
    if (!v) {
      if (off > 0) return null;
      continue;
    }
    const t = -off / v;
    if (v < 0) {
      if (t > a) {
        a = t;
        into = i;
      }
    } else if (t < e) {
      e = t;
      out = i;
    }
  }
  if (a > e) return null;
  const met = (t: number, i: number) =>
    t >= 0 && t <= 1 && !(i === DOOR && Math.abs(x + vx * t) < TENT.door / 2 && y + dy * t < TENT.high);
  return met(a, into) ? a : met(e, out) ? e : null;
}
/** How far along that way it meets a box about someone's or something's foot, or null. From inside it, it doesn't. */
function box(
  p: Prop,
  half: number,
  tall: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let a = 0;
  let e = 1;
  let inside = true;
  const clip = (o: number, d: number, lo: number, hi: number) => {
    if (o < lo || o > hi) inside = false;
    if (!d) return o >= lo && o <= hi;
    const p = (lo - o) / d;
    const q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q));
    e = Math.min(e, Math.max(p, q));
    return a <= e;
  };
  return clip(ox, dx, p.x - half, p.x + half) &&
    clip(oy, dy, p.y, p.y + tall) &&
    clip(oz, dz, p.z - half, p.z + half) &&
    !inside
    ? a
    : null;
}
/** Whether a thing is in the way of a look from one place to another on that tick, which smoke and tents are. */
export function veiled(p: Prop, tick: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  if (p.kind === 'smoke') return clouds(p, tick, ax, ay, az, bx, by, bz);
  return p.kind === 'tent' && cloth(p, ax, ay, az, bx - ax, by - ay, bz - az) !== null;
}
/** How far along a ball's way this tick, 0 to 1, something that is out stops it, or null. */
export function stops(p: Prop, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
  if (p.kind === 'smoke' || p.kind === 'pad') return null;
  if (Math.abs(p.x - ox) > 4 || Math.abs(p.z - oz) > 4) return null;
  if (p.kind === 'tent') return cloth(p, ox, oy, oz, dx, dy, dz);
  const { half, tall } = p.kind === 'duck' ? DUCK : SPRINKLER;
  return box(p, half, tall, ox, oy, oz, dx, dy, dz);
}

/**
 * How far ahead of them each is set down, how much room it wants to each side and up, and how far off the ground that
 * starts, as ground is seldom level.
 */
const ROOM: Partial<Record<Thing, { ahead: number; half: number; tall: number; over: number }>> = {
  pad: { ahead: 1.6, half: 0.6, tall: 1.2, over: 0.35 },
  tent: { ahead: 2.1, half: 1.1, tall: 1.7, over: 0.6 },
  sprinkler: { ahead: 1.3, half: 0.35, tall: 1.1, over: 0.25 },
};
/** Where one set down now would stand, or null if there is no room or floor for it. */
export function spotFor(w: World, b: Body, yaw: number, kind: Thing): { x: number; y: number; z: number } | null {
  const room = ROOM[kind];
  if (!room || !b.ground) return null;
  const { ahead, half, tall, over } = room;
  const x = b.x - Math.sin(yaw) * ahead;
  const z = b.z - Math.cos(yaw) * ahead;
  const eye = eyeOf(b);
  if (Math.abs(x) > w.w / 2 - EDGE - half || Math.abs(z) > w.d / 2 - EDGE - half || !sees(w, b.x, eye, b.z, x, eye, z))
    return null;
  const floor = cast(w, x, eye, z, 0, -1, 0, eye - b.y + 1);
  if (
    !floor ||
    Math.abs(floor.y - b.y) > 0.8 ||
    overlaps(w, x - half, floor.y + over, z - half, x + half, floor.y + tall, z + half) ||
    !clear(w, x, z, half + 0.3)
  )
    return null;
  return { x, y: floor.y, z };
}
/** Something thrown as it starts, to go on by one tick at a time with `flies`. */
export const thrown = (t: Tossed): Nade => ({
  id: t.id,
  by: t.by,
  x: t.x,
  y: t.y,
  z: t.z,
  vx: t.vx,
  vy: t.vy,
  vz: t.vz,
  t: ALOFT,
});
/**
 * Flies it for a tick, bouncing like a grenade. True once it goes off: a moment after it first comes down on something,
 * or at once in water. Where that is, is `rests`.
 */
export function flies(w: World, n: Nade): boolean {
  const falls = n.vy - NADE_GRAVITY * TICK < 0;
  const off = stepNade(w, n);
  if (falls && n.vy >= 0) n.t = Math.min(n.t, FUSE);
  return off || waterAt(w, n.x, n.y, n.z) !== undefined;
}
/** What is under it as it goes off: the floor, or water, which it stays on top of. */
export function rests(w: World, n: Nade): { x: number; y: number; z: number } {
  const floor = cast(w, n.x, n.y + 0.05, n.z, 0, -1, 0, 60);
  const y = floor?.y ?? n.y;
  const water = waterAt(w, n.x, y + 0.05, n.z);
  return { x: n.x, y: water === undefined ? y : Math.max(y, water), z: n.z };
}
/** Throws whoever is on a pad, once they have moved for a tick. `pads` is x, y and z of each about them. */
export function sprung(b: Body, pads: readonly number[]): boolean {
  if (b.climb || b.vy > 1) return false;
  for (let i = 0; i < pads.length; i += 3) {
    const up = b.y - pads[i + 1];
    if (Math.abs(b.x - pads[i]) > PAD.half || Math.abs(b.z - pads[i + 2]) > PAD.half || up > 0.35 || up < -0.6)
      continue;
    b.vy = PAD.up;
    b.ground = false;
    return true;
  }
  return false;
}
