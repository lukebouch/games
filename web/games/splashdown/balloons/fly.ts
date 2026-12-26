// How a hot-air balloon goes, a tick at a time: hot air lifts it, cooling lets it down, and the wind takes it along.
// The server runs it, and so does the browser of everyone in it, so it goes only by the world, the balloon and what is
// done at the burner, and only by sums that come out the same everywhere.
//
// The flame heats the air at the mouth, and that takes a moment to mix with the rest, so it goes on rising for a while
// after the burner stops. What lifts it is how much hotter it is than it needs to be to hang there,
// which is more with more people in it and more the higher it is. The air slows it as it goes faster, so it never
// drops: a cold one comes down as a big sheet would.
import { slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { waterAt } from '../fleet/solid.ts';
import type { Tide } from '../sea/surface.ts';
import { snowAt, type Slip } from '../tempest/slide.ts';
import { leanAt, newFoot, newWind, twisterOf, windAt, type Gale } from '../tempest/wind.ts';
import { BAG, BASKET } from './shape.ts';
import { GUSTY, blowOver, type Winds } from './wind.ts';

/**
 * One of the match's balloons, `id` being its place among them, and all there is to know of how it goes. Replaced every
 * tick, never changed.
 */
export type Balloon = {
  id: number;
  /** The middle of the bottom of its basket. */ x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Which way round it is, as the cosine and sine of its yaw, and how fast it turns, in radians a second. */ c: number;
  s: number;
  turn: number;
  /** How far its top leans over toward +x and +z for each metre up, and how fast that changes. The basket hangs under it and leans with it. */ ax: number;
  az: number;
  wx: number;
  wz: number;
  /** How hot it is inside, 0 to 1, how much heat has yet to rise from its mouth, and how much gas is left, 0 to 1. */ heat: number;
  flame: number;
  gas: number;
  /** How many holes there are in it, and how many people. */ holes: number;
  load: number;
  /** Still tied down. */ tied: boolean;
  /** It rests on something. */ down: boolean;
  /** Ticks for which something has been in its way, and ticks for which it still draws off the other way from under what it was caught by. */ jam: number;
  off: number;
  /** Ticks for which a twister has had it going round, and below nothing, ticks for which that still throws it off. */ reel: number;
  /** BURNS and VENTS. */ on: number;
  /** Ticks since the match began, by which it feels the gusts. */ t: number;
  winds: Winds;
};
export const BURNS = 1;
export const VENTS = 2;

/**
 * How hot it must be to hang there with one person in it, how much hotter for each of the rest, and for being this
 * high, in metres, and how much heat makes how much lift, in metres a second a second.
 */
const HANGS = 0.5;
const EACH = 0.022;
const THIN = 170;
const LIFT = 4.2;
/** The most it is pulled up and down, as heat over or under what it needs. */
const UP = 0.3;
const DOWN = 0.32;
/** How the air slows it going up and down. */
const DRAG = 0.115;
/**
 * What share of its heat it loses in a second, how much sooner for each hole, what the burner gives it in a second, how
 * much of the heat at its mouth rises in a second, and what share of its heat it lets out in a second.
 */
const COOLS = 0.034;
const LEAK = 0.3;
const BURNER = 0.088;
const MIXES = 0.65;
const VENT = 0.3;
/** Seconds the burner goes on for with all its gas. */
export const GAS = 52;
/** How far under what it needs one that is tied down is kept warm, and one that has been left standing. */
const WARM = 0.025;
const IDLE = 0.13;
/**
 * How hard the wind takes hold of it, and what lets go of that: how hard the ground does, in metres a second a second.
 */
const HOLD = 0.36;
const GRIP = 4.2;
/** How it swings: how stiffly and how soon that dies down, and the furthest it leans. */
const SWING = 1.05;
const SETTLES = 0.42;
const LEAN = 0.62;
/** How fast it must come down to bounce, and how much of that it keeps. */
const HARD = 0.9;
const BOUNCE = 0.24;
/** Over how high it gets no more lift. */
export const CEILING = 94;
/** How near the edge of the field it gets. */
const EDGE = 4;
/**
 * Ticks for which something is in its way before the wind in its cloth starts to lift it over that, before the cloth
 * gives and is pulled through, and before nothing but the ground holds it, so that it is never caught for good.
 */
const RIDES = 40;
const GIVES = 240;
const FREE = 660;
/** Ticks for which it draws off again when what is in its way is over it, and how fast, in metres a second. */
const DRAWS = 100;
const BACK = 2.4;
/**
 * A twister: wind this hard has it off its ropes and going round, how soon it goes along with that, how much of what
 * rises in there takes it up, and at the most, and how fast it spins. In metres a second, and a second a second.
 */
const REELS = 9;
const SWEPT = 1.5;
const RAISED = 0.3;
const RAISES = 2.8;
const SPINS = 1.5;
/**
 * How hard it may blow before it is pushed out from there, so that it goes round and is not drawn in, how much, how
 * many ticks round it goes, and then for how many and how fast it is thrown off.
 */
const KEEPS = 14;
const SHIES = 1.3;
const ROUND = 280;
const THROWN = 420;
const OFF = 10;
/**
 * How deep snow has to be to take one along, in metres, and how fast one is lifted out of what has set round it, in
 * metres a second.
 */
const DEEP = 0.4;
const FREES = 5;
/** How deep it sits in water. */
const DRAFT = 0.12;

export const resting = (id: number, x: number, y: number, z: number, winds: Winds): Balloon => ({
  id,
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  c: 1,
  s: 0,
  turn: 0,
  ax: 0,
  az: 0,
  wx: 0,
  wz: 0,
  heat: HANGS - WARM,
  flame: 0,
  gas: 1,
  holes: 0,
  load: 0,
  tied: true,
  down: true,
  jam: 0,
  off: 0,
  reel: 0,
  on: 0,
  t: 0,
  winds,
});
const lim = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** How hot it must be to stay at the height it is. */
export const needs = (q: Balloon) => {
  const h = q.y > 0 ? q.y / THIN : 0;
  return HANGS + EACH * (q.load > 1 ? q.load - 1 : 0) + h * h + (q.y > CEILING ? (q.y - CEILING) * 0.04 : 0);
};
/** How much hotter than it needs to be keeps it going up that fast. */
export const heatFor = (v: number) => (v * Math.abs(v) * DRAG) / LIFT;
/** From 1 down to -1 and up again, every `n` ticks. */
const wave = (t: number, n: number) => {
  const u = (t % n) / n;
  const v = u < 0.5 ? 4 * u - 1 : 3 - 4 * u;
  return v * (1.5 - 0.5 * v * v);
};
const air = { x: 0, z: 0 };
const foot = newFoot();
const gust = newWind();

/** How far it can go along an axis: basket, burner and cloth. */
function goes(w: World, q: Balloon, axis: 0 | 1 | 2, d: number): number {
  if (!d) return 0;
  const free = q.jam > FREE;
  const r = BASKET.half;
  const half = q.jam > GIVES ? Math.max(r, BAG.half - (q.jam - GIVES) * 0.012) : BAG.half;
  if (free) {
    // Only the ground is left.
    if (axis === 1) return d;
    return slide({ ...w, grid: NONE(w) } as World, axis, d, q.x - r, q.y, q.z - r, q.x + r, q.y + BASKET.high, q.z + r);
  }
  const by = slide(w, axis, d, q.x - r, q.y, q.z - r, q.x + r, q.y + BASKET.tall, q.z + r);
  return (
    by &&
    slide(
      w,
      axis,
      by,
      q.x + q.ax * 8 - half,
      q.y + BAG.low,
      q.z + q.az * 8 - half,
      q.x + q.ax * 8 + half,
      q.y + BAG.high,
      q.z + q.az * 8 + half,
    )
  );
}
const none = new WeakMap<object, World['grid']>();
/** A field with nothing on it. */
function NONE(w: World): World['grid'] {
  let g = none.get(w.terrain);
  if (!g)
    none.set(
      w.terrain,
      (g = {
        start: new Int32Array(w.w * w.d + 1),
        ids: new Int32Array(0),
        b: new Float64Array(0),
        see: new Uint8Array(0),
      }),
    );
  return g;
}

/** What else goes about on the island that has to do with it: the great wave, a twister and an avalanche. */
export type About = { tide?: Tide; gale?: Gale; slip?: Slip };
/**
 * The twister's wind where its cloth is, added to `air`, and how much of a hold it has on it, 0 to 1. It draws a
 * balloon round it, a good way out, and after a turn or two throws it off.
 */
function reels(w: World, q: Balloon, gale: Gale): number {
  const f = twisterOf(w, gale.id).at(gale.t, foot);
  const y = q.y + 8;
  const { v } = windAt(f, q.x, y, q.z, gust);
  if (v > REELS) q.reel = q.reel < 0 ? q.reel + 1 : q.reel + 1 > ROUND ? -THROWN : q.reel + 1;
  else if (q.reel > 0) q.reel--;
  else if (q.reel < 0) q.reel++;
  if (v < 1) return 0;
  const k = leanAt(y > f.y ? y - f.y : 0);
  const dx = q.x - f.x - f.lx * k;
  const dz = q.z - f.z - f.lz * k;
  const r = Math.sqrt(dx * dx + dz * dz) || 0.001;
  const x = dx / r;
  const z = dz / r;
  const in_ = gust.x * x + gust.z * z;
  // Out past where it blows hardest, and once it has had its turn no longer inward at all.
  const out = (v > KEEPS ? (v - KEEPS) * SHIES : 0) + (q.reel < 0 ? OFF - (in_ < 0 ? in_ : 0) : 0);
  air.x += gust.x + x * out;
  air.z += gust.z + z * out;
  return v > 12 ? 1 : v / 12;
}

/** One tick of it, with the burner on, or its vent open, or neither. */
export function fly(w: World, was: Balloon, burn: boolean, vent: boolean, { tide, gale, slip }: About = {}): Balloon {
  const q = { ...was };
  const need = needs(q);
  const sea = waterAt(w, q.x, q.z, tide, true);
  const top = sea ? sea.y - DRAFT : -Infinity;
  q.on = 0;
  q.t++;
  // ---- Heat
  if (burn && q.gas > 0) {
    q.flame += BURNER * TICK;
    q.gas = Math.max(0, q.gas - TICK / GAS);
    q.on = BURNS;
  }
  const rises = q.flame * MIXES * TICK;
  q.flame -= rises;
  q.heat += rises - q.heat * COOLS * (1 + LEAK * q.holes) * TICK;
  if (vent) {
    q.heat -= q.heat * VENT * TICK;
    q.on |= VENTS;
  }
  if (q.heat > 1) q.heat = 1;
  // Standing somewhere with nobody in it, its pilot light keeps it from going cold.
  if (q.down && !q.load && q.gas > 0 && !vent && q.heat < need - IDLE) q.heat = need - IDLE;
  blowOver(q.winds, q.x, q.y + 1, q.z, w.w / 2, w.d / 2, air);
  const has = gale ? reels(w, q, gale) : 0;
  const hold = HOLD + (SWEPT - HOLD) * has;
  const snow = slip && snowAt(w, q.x, q.z, slip);
  const moves =
    snow && snow.deep > DEEP && q.y < snow.y - 0.1 && snow.vx * snow.vx + snow.vz * snow.vz > 0.4 ? snow : null;
  if (!gale) q.reel = 0;
  if (w.high && q.down) {
    const h = under(w, q);
    if (q.y < h) {
      const up = h - q.y;
      q.y += up < FREES * TICK ? up : FREES * TICK;
    }
  }
  if (q.tied && !moves && !(has && gust.v > REELS)) {
    // Somebody sees to it that it stands there ready, till someone gets in. It pulls at its ropes, and they are let go
    // of as it has the heat to go, or as the sea takes it.
    if (!q.load && q.heat < need - WARM) q.heat = need - WARM;
    if (q.heat < need + 0.012 && top < q.y + 0.25) {
      sways(q, air.x * hold * 0.5, air.z * hold * 0.5);
      return q;
    }
  }
  q.tied = false;
  // ---- Up and down
  const over = q.heat - need;
  const afloat = q.y < top + 0.03;
  q.vy +=
    (lim(over, -DOWN, UP) * LIFT -
      q.vy * Math.abs(q.vy) * DRAG +
      (q.down ? 0 : q.winds[GUSTY] * (wave(q.t, 193) + wave(q.t, 311)) * 0.55)) *
    TICK;
  if (has && gust.v > REELS) {
    const up = gust.y * RAISED;
    q.vy += (up > RAISES ? RAISES : up) * TICK;
  }
  // Something in its way, with the wind still in it: up and over.
  if (q.jam > RIDES && q.vy < 1.4) q.vy += 2.4 * TICK;
  // ---- Along
  if (q.off) {
    q.off--;
    const v = Math.sqrt(air.x * air.x + air.z * air.z) || 1;
    air.x *= -BACK / v;
    air.z *= -BACK / v;
  }
  const px = (air.x - q.vx) * hold;
  const pz = (air.z - q.vz) * hold;
  q.vx += px * TICK;
  q.vz += pz * TICK;
  if (q.down && !afloat) {
    // How hard it sits on the ground says how hard that holds it.
    const v = Math.sqrt(q.vx * q.vx + q.vz * q.vz);
    const g = GRIP * lim(-over / 0.16 + 0.15, 0, 1) * TICK;
    const k = v > g ? (v - g) / v : 0;
    q.vx *= k;
    q.vz *= k;
  } else if (afloat && sea) {
    q.vx += (sea.vx - q.vx) * 2.2 * TICK;
    q.vz += (sea.vz - q.vz) * 2.2 * TICK;
  }
  if (moves) {
    const e = 5 * TICK * (moves.deep < 1 ? moves.deep : 1);
    q.vx += (moves.vx - q.vx) * e;
    q.vz += (moves.vz - q.vz) * e;
  }
  // ---- What is in its way
  const ex = w.w / 2 - EDGE;
  const ez = w.d / 2 - EDGE;
  const mx = lim(q.x + q.vx * TICK, -ex, ex) - q.x;
  const mz = lim(q.z + q.vz * TICK, -ez, ez) - q.z;
  let stuck = false;
  const dx = goes(w, q, 0, mx);
  if (dx - mx > 1e-6 || dx - mx < -1e-6) {
    stuck = true;
    q.vx *= -0.2;
  }
  q.x += dx;
  const dz = goes(w, q, 2, mz);
  if (dz - mz > 1e-6 || dz - mz < -1e-6) {
    stuck = true;
    q.vz *= -0.2;
  }
  q.z += dz;
  let my = q.vy * TICK;
  // Water comes up under it.
  if (q.y + my < top) my = Math.min(top - q.y, 12 * TICK);
  let dy = goes(w, q, 1, my);
  const lands = (my < 0 && dy > my + 1e-7) || q.y + dy <= top + 0.02;
  if (q.jam > FREE) {
    const h = under(w, q);
    if (q.y + dy < h) dy = h - q.y;
  }
  q.y += dy;
  if (lands) {
    if (!q.down && q.vy < -HARD) {
      q.vy *= -BOUNCE;
      // The basket stops and the rest goes on: over it leans.
      q.wx += q.vx * 0.1;
      q.wz += q.vz * 0.1;
      q.vx *= 0.72;
      q.vz *= 0.72;
    } else {
      q.vy = 0;
      q.down = true;
    }
  } else {
    if (my > 0 && dy < my - 1e-7) {
      stuck = true;
      q.vy = 0;
      if (q.jam > RIDES && !q.off) q.off = DRAWS;
    }
    q.down = q.down && dy < 0.002 && q.vy < 0.12;
  }
  // Only while it would go on if it could.
  q.jam = stuck && (!q.down || over > -0.03) ? q.jam + 1 : q.off ? q.jam : Math.max(0, q.jam - 6);
  sways(q, px, pz);
  // ---- Round
  const spin = q.down ? 0 : 0.075 * wave(q.t + q.id * 997, 2903) + SPINS * has * has;
  q.turn += (spin - q.turn) * 0.5 * TICK;
  const e = q.turn * TICK;
  const c = q.c - q.s * e;
  const s = q.s + q.c * e;
  const l = Math.sqrt(c * c + s * s);
  q.c = c / l;
  q.s = s / l;
  return q;
}
/** The highest ground under its basket. */
function under(w: World, q: Balloon): number {
  const h = w.high ?? w.terrain.h;
  const r = BASKET.half;
  const hw = w.w / 2;
  const hd = w.d / 2;
  let top = -Infinity;
  for (let k = Math.floor(q.z - r + hd); k <= Math.floor(q.z + r + hd); k++) {
    for (let i = Math.floor(q.x - r + hw); i <= Math.floor(q.x + r + hw); i++) {
      if (i >= 0 && k >= 0 && i < w.w && k < w.d && h[k * w.w + i] > top) top = h[k * w.w + i];
    }
  }
  return top;
}
/**
 * The cloth goes ahead with the wind and the basket swings after it, back and forth under it till that dies down. `px`
 * and `pz` are how hard the wind pulls.
 */
function sways(q: Balloon, px: number, pz: number) {
  const g = q.winds[GUSTY] * 0.05;
  const tx = px * 0.1 + g * wave(q.t, 271);
  const tz = pz * 0.1 + g * wave(q.t + 90, 337);
  q.wx += ((tx - q.ax) * SWING - q.wx * SETTLES) * TICK;
  q.wz += ((tz - q.az) * SWING - q.wz * SETTLES) * TICK;
  q.ax += q.wx * TICK;
  q.az += q.wz * TICK;
  if (q.ax > LEAN || q.ax < -LEAN) {
    q.ax = lim(q.ax, -LEAN, LEAN);
    q.wx = 0;
  }
  if (q.az > LEAN || q.az < -LEAN) {
    q.az = lim(q.az, -LEAN, LEAN);
    q.wz = 0;
  }
}
