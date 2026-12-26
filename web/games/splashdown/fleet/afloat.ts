// How a speedboat, a jet ski and a swan boat go, a tick at a time: on the water, over a ramp and up a beach.
import { groundAt, type World } from '../../../engine/world.ts';
import { clamp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Surface } from '../sea/surface.ts';
import { DRAFT, SPEC } from './craft.ts';
import { AGROUND, ALOFT, type Drive } from './drive.ts';
import { ease, limit, type Fits } from './motion.ts';
import { bob, boosting, climbsMore, goAlong, pull, settle, turnRound, type Going } from './moves.ts';
import { room, under, waterAt } from './solid.ts';

/**
 * What each hull is like: how tight it turns, how fast it turns at all, how it keeps from sliding, how it leans and
 * lifts its bow, and how hard it bobs. A motor pushes a hull up onto the water and is no use where that is shallow, and
 * its wash turns it a little even from still. A swan boat is pedalled.
 */
const HULL = {
  speedboat: { tight: 8, spin: 1.25, keel: 2.3, lean: 0.019, bow: 0.16, bob: 5.5, damp: 0.62, motor: true },
  jetski: { tight: 5, spin: 2.1, keel: 3, lean: 0.021, bow: 0.17, bob: 7.5, damp: 0.42, motor: true },
  pedalo: { tight: 1.6, spin: 0.85, keel: 2.6, lean: 0.03, bow: 0.02, bob: 5, damp: 0.5, motor: false },
} as const;
const hullOf = (q: Drive) => HULL[q.kind as keyof typeof HULL];
/**
 * The chop out on open water, in metres over its middle: always the same in the same place, so that both sides have it.
 */
const chop = (x: number, z: number) =>
  0.17 * Math.sin(x * 0.42 + z * 0.19) + 0.13 * Math.sin(z * 0.53 - x * 0.23 + 1.3) + 0.06 * Math.sin((x + z) * 0.9);
/** How high a step out of the water a hull slides up, of the shore and of anything built: not onto a dock. */
const SHORE = 0.62;
const DOCK = 0.44;
/** Once its bow is over boards, it is on a ramp, and goes on up the next step. */
const RAMP = 0.62;
/** How high it is over what holds it up while it still counts as on it. */
const ON = 0.3;
/** The share of how it is tipped that its keel feels, as it isn't as long down there. */
const KEELED = 0.6;

/** Whether there are boards right under it there, near enough to its keel to matter. */
const decked = (w: World, x: number, z: number, y: number) => {
  const top = under(w, x, z, y, 0, 0);
  return top > y - 0.9 && top > groundAt(w, x, z) + 0.3;
};

/** Motor and rudder: how fast it goes and turns, and how fast it goes the way it points through the water. */
function sails({ w, q, k, manned }: Going, sea: Surface | null, wet: boolean): number {
  const spec = SPEC[q.kind];
  const hull = hullOf(q);
  const on = q.up < ON;
  const dryHold = on ? 0.35 : 0.06;
  const hold = wet ? 1 : dryHold;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const boost = boosting(q, k, spec.boost > 1 && wet);
  const runX = sea ? sea.vx : 0;
  const runZ = sea ? sea.vz : 0;
  const wx = q.vx - runX;
  const wz = q.vz - runZ;
  let v = wx * fx + wz * fz;
  let side = wx * -fz + wz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(8);
  if (on) {
    const top = spec.top * (boost ? spec.boost : 1) * (hull.motor ? bites(w, q, sea, wet) : 1);
    v = pull(v, manned ? k.fwd : 0, {
      top: Math.max(top, 1.6),
      back: Math.max(spec.back * (wet ? 1 : 0.4), 1.5),
      go: spec.go * (boost ? 1.6 : 1) * (wet ? 1 : 0.5),
      brake: spec.go * 1.3,
      drag: manned ? 1.6 + Math.abs(v) * 0.16 : 1 + Math.abs(v) * 0.4,
    });
    side *= Math.exp(-hull.keel * hold * TICK);
  }
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * 5, TICK * 5);
  // A jet or a propeller turns it a little even from still, and backwards it answers the other way round.
  const push = Math.abs(v) / hull.tight + (manned ? Math.abs(k.fwd) * 0.35 : 0) + (hull.motor ? 0.12 : 0.5);
  q.turn += (-q.steer * Math.min(hull.spin, push) * (v < -0.4 ? -1 : 1) - q.turn) * ease(5) * hold;
  q.vx = fx * v - fz * side + runX;
  q.vz = fz * v + fx * side + runZ;
  return v;
}
/** The share of its best that a motor does here: less in the shallows, and next to nothing on land but for a ramp. */
function bites(w: World, q: Drive, sea: Surface | null, wet: boolean): number {
  if (!sea || !wet) return decked(w, q.x, q.z, q.y) ? 1 : 0.12;
  const { long } = SPEC[q.kind];
  const bow = groundAt(w, q.x - Math.sin(q.yaw) * long, q.z - Math.cos(q.yaw) * long);
  const depth = sea.y - Math.max(groundAt(w, q.x, q.z), bow);
  return clamp((depth - 0.3) / 1.6, 0.3, 1);
}

/**
 * What was found under it, this tick: at how many of the four places it is dry, at how many of those on something built,
 * how open the water is, from 0 to 4, and which way the water lies.
 */
const found = { dry: 0, built: 0, open: 0, x: 0, z: 0 };
/** How high its middle is held at a place under it by the water, or by the ground under its keel. */
function lift({ w, q, tide }: Going, across: number, ahead: number, shore: number, dock: number): number {
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const rise = Math.sin(q.pitch);
  const keel = DRAFT[q.kind]! * 0.8;
  const x = q.x + fx * ahead - fz * across;
  const z = q.z + fz * ahead + fx * across;
  const top = waterAt(w, x, z, tide);
  const bed = under(w, x, z, q.y + rise * KEELED * ahead - keel, shore, dock) + keel;
  const deep = top ? top.y - bed : -1;
  if (!top || deep < 0) {
    found.dry++;
    if (bed - keel > groundAt(w, x, z) + 0.1) found.built++;
    found.x -= x - q.x;
    found.z -= z - q.z;
    return bed;
  }
  // Chop only where it is deep and wide enough for some.
  const open = clamp((deep - 1.4) / 3, 0, 1);
  found.open += open;
  return top.y + chop(x, z) * open * (hullOf(q).motor ? 1 : 0.35);
}
/** It scrapes to a stop, and slides back toward the water by itself. Boards are slick, so that it flies off a ramp. */
function scrape(q: Drive) {
  const { dry, built } = found;
  const drag = Math.exp(-(1.5 * dry - 1.4 * built) * TICK);
  q.vx = toward(q.vx * drag, 0, dry * 0.35 * TICK);
  q.vz = toward(q.vz * drag, 0, dry * 0.35 * TICK);
  if (dry < 4) {
    const far = Math.hypot(found.x, found.z) || 1;
    q.vx += (found.x / far) * 2.2 * TICK;
    q.vz += (found.z / far) * 2.2 * TICK;
  }
  q.on |= AGROUND;
}

export function afloat(going: Going) {
  const { w, q, tide, near } = going;
  const spec = SPEC[q.kind];
  const hull = hullOf(q);
  const sea = waterAt(w, q.x, q.z, tide);
  const wet = !!sea && q.up < ON;
  const v = sails(going, sea, wet);

  const rise = Math.sin(q.pitch);
  const shore = SHORE + climbsMore(going);
  const bowX = q.x - Math.sin(q.yaw) * spec.long * 0.7;
  const bowZ = q.z - Math.cos(q.yaw) * spec.long * 0.7;
  const dock = decked(w, bowX, bowZ, q.y) ? RAMP : DOCK;
  const tilted =
    (rise: number): Fits =>
    (x, y, z, yaw) =>
      room(w, q.kind, x, y, z, yaw, rise * KEELED, shore, dock);
  const fits = tilted(rise);
  const most = spec.top * spec.boost * 1.12 + (sea ? Math.hypot(sea.vx, sea.vz) : 0);
  const fast = Math.min(most, limit(q, most));
  turnRound(q, fits, near);
  goAlong(q, fits, near);

  const long = spec.long * 0.72;
  const half = spec.wide * 0.7;
  found.dry = found.built = found.open = found.x = found.z = 0;
  const bow = lift(going, 0, long, shore, dock);
  const stern = lift(going, 0, -long, shore, dock);
  const left = lift(going, -half, 0, shore, dock);
  const right = lift(going, half, 0, shore, dock);
  const { dry, open } = found;
  const was = q.y - q.up;
  // Going fast it comes up onto the water and skims.
  const planes = wet && hull.motor && !(q.on & AGROUND);
  if (dry) scrape(q);
  let on = (bow + stern + left + right) / 4 + (planes ? clamp(fast / spec.top, 0, 1.2) * 0.14 : 0);
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  for (const p of spec.posts) {
    const lies = rise * KEELED * p;
    on = Math.max(on, under(w, q.x + fx * p, q.z + fz * p, q.y + lies, shore, dock) - lies);
  }
  const swell = clamp((on - was) / TICK, -fast * 0.5 - 1, fast * 0.4 + 1) * (0.55 + (0.45 * open) / 4);
  bob(q, on, swell, { stiff: dry > 1 ? 10 : hull.bob, damp: hull.damp, give: 0.42 });
  if (q.up > 0.3) q.on |= ALOFT;

  // It tips with the water, with its bow up as it gathers speed, or the way it flies.
  const air = clamp(q.up / 0.4, 0, 1);
  let nose = Math.atan2(q.vy, Math.max(8, fast)) * 0.8;
  if (air < 1) {
    const share = fast / spec.top;
    const hump = share * Math.exp(1 - share * 2.4) * 1.6;
    nose = Math.atan2(bow - stern, 2 * long) + (wet && v > 0 ? hull.bow * (hump + Math.max(0, q.gas) * 0.25) : 0);
  }
  const over =
    Math.atan2(left - right, 2 * half) * (1 - air) - clamp(q.turn * v * hull.lean, -0.42, 0.42) * (dry ? 0.2 : 1);
  settle(going, on, q.pitch + (clamp(nose, -0.5, 0.55) - q.pitch) * ease(air < 1 ? 7 : 2.5), fits, tilted);
  q.roll += (clamp(over, -0.5, 0.5) - q.roll) * ease(6);
}
