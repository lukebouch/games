// What moving water does to whoever is in it, a tick at a time: it slows them, pushes them along, and if it is deep and
// fast enough takes them off their feet. The server and browsers both run it.
import type { Control } from '../fight/messages.ts';
import { carried, eyeOf, heightOf, trigger, type Weapon } from '../fight/guns.ts';
import { GRAVITY, HALF, TALL, ticks } from '../fight/numbers.ts';
import { airy, slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { seaAt, type Surface } from '../sea/surface.ts';
import { breathe } from '../sea/swim.ts';
import { heldJump, struggle, unarmed } from '../tempest/caught.ts';
import { LASTS } from './wave.ts';

/**
 * Off their feet, for `t` ticks so far. Below nothing, that long after it, in which nothing takes them off their feet
 * again.
 */
export type Tumble = { t: number };

/**
 * Water this deep or more, in metres, can take someone off their feet, once its depth times its speed is over this, in
 * square metres a second: a metre of it at a walk, or up to the knee at a run.
 */
const DEEP = 0.45;
const KNOCKS = 1.9;
/** Deeper than this over their heads they are under the worst of it. */
const UNDER_IT = 1.6;
/**
 * Ticks they are held under, the least they tumble for, the most, and for how long after that they can keep their feet.
 */
const HELD = ticks(1.1);
const LEAST = ticks(1.3);
const MOST = ticks(2.6);
const STEADY = ticks(2);
/** Ticks of tumbling after which it has torn the gun out of their hands. */
export const TORN = ticks(0.5);
/** Ticks of breath that each tick held under costs. */
const GULP = 3;
/**
 * How quickly water takes them to its own speed, how fast they can struggle against it, and how deep their feet hang
 * while they are held under and after.
 */
const DRAG = 5;
const STRUGGLE = 1.4;
const SUNK = 2.3;
const AFLOAT = 1.3;
/**
 * How much of their pace wading up to the waist costs them, and how much of the water's speed it takes them along with.
 */
const SLOWS = 0.6;
const TAKES = 0.55;

/** The wave goes on by a tick for them, whatever else they do. */
export function onward(b: Jumper) {
  if (!b.tide) return;
  const t = b.tide.t + 1;
  if (t * TICK < LASTS) b.tide = { ...b.tide, t };
  else delete b.tide;
}
const dry = new WeakMap<World, World>();
/** The same field without its sea, for whoever is on their feet while the sea is somewhere else than it was. */
export function drained(w: World): World {
  let d = dry.get(w);
  if (!d) dry.set(w, (d = { ...w, water: w.water.filter(q => !q.deep) }));
  return d;
}
type Round = { s: Surface; deep: number };
/** The water round their feet and how deep it is there. */
function round(w: World, b: Jumper): Round | null {
  const s = seaAt(w, b.x, b.z, b.tide);
  return !s || b.y >= s.y || airy(w, b.x, b.y + 0.5, b.z) ? null : { s, deep: s.y - b.y };
}
export const wading = (w: World, b: Jumper) => (round(w, b)?.deep ?? 0) > 0.1;

export const swept: Way = (w, b, m, k) => {
  if ((!b.tide && !b.tumble) || b.drive || b.seat || b.rail) {
    delete b.tumble;
    return null;
  }
  const water = round(w, b);
  const had = b.tumble;
  steadies(b);
  const tumbling = !!had && had.t >= 0;
  if (!water) {
    if (tumbling) b.tumble = { t: -STEADY };
    return null;
  }
  if (tumbling) return tumbles(w, b, m, k, water, had.t);
  const { s, deep } = water;
  if (!had && !b.climb && deep > DEEP && deep < TALL + UNDER_IT && forceOn(b, water) > KNOCKS) {
    delete b.swim;
    delete b.glide;
    delete b.line;
    return tumbles(w, b, m, k, water, 0);
  }
  // Swimmers and those in only to the ankles go on as they do. Waders go slower, and are carried along.
  if (b.swim || deep < 0.1) return null;
  const f = Math.min(1, deep / 1.1);
  b.pace = (b.pace ?? 1) * (1 - SLOWS * f);
  push(w, b, s.vx * f * TAKES * TICK, s.vz * f * TAKES * TICK);
  return null;
};
/** A tick less until it can take them off their feet again. */
function steadies(b: Jumper) {
  if (!b.tumble || b.tumble.t >= 0) return;
  if (b.tumble.t === -1) delete b.tumble;
  else b.tumble = { t: b.tumble.t + 1 };
}
/** How hard water pulls at them: how deep it is, up to the chest, by how fast it goes, and goes past them. */
function forceOn(b: Jumper, { s, deep }: Round) {
  const speed = Math.sqrt(s.vx * s.vx + s.vz * s.vz);
  const rx = s.vx - b.vx;
  const rz = s.vz - b.vz;
  const past = Math.sqrt(rx * rx + rz * rz);
  return Math.min(deep, 1.5) * Math.min(speed, past);
}
/** Rolled over and over and taken along, `t` ticks into it, with their arms about their head. */
function tumbles(w: World, b: Jumper, m: Weapon, k: Control, water: Round, t: number) {
  const { s, deep } = water;
  const force = forceOn(b, water);
  heldJump(b, k);
  const way = struggle(k);
  const r = 1 + DRAG * TICK;
  const wx = s.vx + way.x * STRUGGLE;
  const wz = s.vz + way.z * STRUGGLE;
  b.vx = wx + (b.vx - wx) / r;
  b.vz = wz + (b.vz - wz) / r;
  const rest = s.y - (t < HELD ? SUNK : AFLOAT);
  b.vy += Math.max(-GRAVITY, Math.min(16, (rest - b.y) * 14 - b.vy * 6)) * TICK;
  carried(w, b);
  // Held under, or as good as.
  if (t < HELD) {
    for (let i = 0; i < GULP; i++) breathe(b, true);
  } else {
    breathe(b, eyeOf(b) < s.y);
  }
  trigger(m, unarmed(k), b);
  // Washed up against something they are left there, rather than rolled about for as long as it lasts.
  const left = deep < DEEP || b.vx * b.vx + b.vz * b.vz < 1 || force < KNOCKS * 0.5;
  const done = t + 1 >= MOST || (t + 1 >= LEAST && left);
  b.tumble = { t: done ? -STEADY : t + 1 };
  return false;
}
/** Moves them along, as far as there is room. */
export function push(w: World, b: Jumper, x: number, z: number) {
  const h = heightOf(b);
  const y = b.y + 0.02;
  const r = HALF;
  if (x) b.x += slide(w, 0, x, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
  if (z) b.z += slide(w, 2, z, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
}
