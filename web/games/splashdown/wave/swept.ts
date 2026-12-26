// What moving water does to whoever is in it, a tick at a time: it slows them, pushes them along, and if it is deep and
// fast enough takes them off their feet. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { airy, slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { seaAt, type Surface } from '../sea/surface.ts';
import { breathe } from '../sea/swim.ts';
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
const HELD = G.ticks(1.1);
const LEAST = G.ticks(1.3);
const MOST = G.ticks(2.6);
const STEADY = G.ticks(2);
/** Ticks of tumbling after which it has torn the gun out of their hands. */
export const TORN = G.ticks(0.5);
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
/** The water round their feet and how deep it is there. */
function round(w: World, b: Jumper): { s: Surface; deep: number } | null {
  const s = seaAt(w, b.x, b.z, b.tide);
  return !s || b.y >= s.y || airy(w, b.x, b.y + 0.5, b.z) ? null : { s, deep: s.y - b.y };
}
export const wading = (w: World, b: Jumper) => (round(w, b)?.deep ?? 0) > 0.1;

export const swept: Way = (w, b, m, k) => {
  if ((!b.tide && !b.tumble) || b.drive || b.seat || b.rail) {
    delete b.tumble;
    return null;
  }
  const in_ = round(w, b);
  const u = b.tumble;
  if (u && u.t < 0) {
    if (u.t === -1) delete b.tumble;
    else b.tumble = { t: u.t + 1 };
  }
  if (!in_) {
    if (u && u.t >= 0) b.tumble = { t: -STEADY };
    return null;
  }
  const { s, deep } = in_;
  const speed = Math.sqrt(s.vx * s.vx + s.vz * s.vz);
  const rx = s.vx - b.vx;
  const rz = s.vz - b.vz;
  const past = Math.sqrt(rx * rx + rz * rz);
  let t = u ? u.t : -1;
  if (
    !u &&
    !b.climb &&
    deep > DEEP &&
    deep < G.TALL + UNDER_IT &&
    Math.min(deep, 1.5) * Math.min(speed, past) > KNOCKS
  ) {
    t = 0;
    delete b.swim;
    delete b.glide;
    delete b.line;
  }
  if (t < 0) {
    // Swimmers and those in only to the ankles go on as they do. Waders go slower, and are carried along.
    if (b.swim || deep < 0.1) return null;
    const f = Math.min(1, deep / 1.1);
    b.pace = (b.pace ?? 1) * (1 - SLOWS * f);
    push(w, b, s.vx * f * TAKES * TICK, s.vz * f * TAKES * TICK);
    return null;
  }
  // Rolled over and over and taken along, with their arms about their head.
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  const sin = Math.sin(k.yaw);
  const cos = Math.cos(k.yaw);
  const l = Math.max(1, Math.sqrt(k.side * k.side + k.fwd * k.fwd));
  const dx = (cos * k.side - sin * k.fwd) / l;
  const dz = (-sin * k.side - cos * k.fwd) / l;
  const r = 1 + DRAG * TICK;
  const wx = s.vx + dx * STRUGGLE;
  const wz = s.vz + dz * STRUGGLE;
  b.vx = wx + (b.vx - wx) / r;
  b.vz = wz + (b.vz - wz) / r;
  const rest = s.y - (t < HELD ? SUNK : AFLOAT);
  b.vy += Math.max(-G.GRAVITY, Math.min(16, (rest - b.y) * 14 - b.vy * 6)) * TICK;
  P.carried(w, b);
  // Held under, or as good as.
  if (t < HELD) {
    for (let i = 0; i < GULP; i++) breathe(b, true);
  } else {
    breathe(b, P.eyeOf(b) < s.y);
  }
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  t++;
  // Washed up against something they are left there, rather than rolled about for as long as it lasts.
  b.tumble =
    t >= MOST ||
    (t >= LEAST &&
      (deep < DEEP || b.vx * b.vx + b.vz * b.vz < 1 || Math.min(deep, 1.5) * Math.min(speed, past) < KNOCKS * 0.5))
      ? { t: -STEADY }
      : { t };
  return false;
};
/** Moves them along, as far as there is room. */
export function push(w: World, b: Jumper, x: number, z: number) {
  const h = P.heightOf(b);
  const y = b.y + 0.02;
  const r = G.HALF;
  if (x) b.x += slide(w, 0, x, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
  if (z) b.z += slide(w, 2, z, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
}
