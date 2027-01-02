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
import { limit } from '../exact.ts';
import { waterAt } from '../fleet/solid.ts';
import type { Tide } from '../sea/surface.ts';
import { snowAt, type Slip } from '../tempest/slide.ts';
import { leanAt, newFoot, newWind, twisterOf, windAt, type Gale } from '../tempest/wind.ts';
import { SEIZES, closes, putBack, turnBack, type Fence } from './fence.ts';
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
  /**
   * How far its top leans over toward +x and +z for each metre up, and how fast that changes. The basket hangs under it
   * and leans with it.
   */
  ax: number;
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
  /**
   * Ticks for which something has been in its way, and ticks for which it still draws off the other way from under what
   * it was caught by.
   */
  jam: number;
  off: number;
  /**
   * Ticks for which a twister has had it going round, and below nothing, ticks for which that still throws it off.
   */
  reel: number;
  /** BURNS and VENTS. */ on: number;
  /** Ticks since the match began, by which it feels the gusts. */ t: number;
  winds: Winds;
  /** The ring, once the match is on, which keeps it in while it is in the air. */ fence?: Fence;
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
const GAS = 52;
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
  const r = BASKET.half;
  if (q.jam > FREE) {
    // Only the ground is left.
    if (axis === 1) return d;
    const bare = { ...w, grid: emptyGrid(w) } as World;
    return slide(bare, axis, d, q.x - r, q.y, q.z - r, q.x + r, q.y + BASKET.high, q.z + r);
  }
  const by = slide(w, axis, d, q.x - r, q.y, q.z - r, q.x + r, q.y + BASKET.tall, q.z + r);
  if (!by) return by;
  const half = q.jam > GIVES ? Math.max(r, BAG.half - (q.jam - GIVES) * 0.012) : BAG.half;
  const x = q.x + q.ax * 8;
  const z = q.z + q.az * 8;
  return slide(w, axis, by, x - half, q.y + BAG.low, z - half, x + half, q.y + BAG.high, z + half);
}
const empty = new WeakMap<object, World['grid']>();
/** That of a field with nothing on it. */
function emptyGrid(w: World): World['grid'] {
  let grid = empty.get(w.terrain);
  if (!grid) {
    const start = new Int32Array(w.w * w.d + 1);
    grid = { start, ids: new Int32Array(0), b: new Float64Array(0), see: new Uint8Array(0) };
    empty.set(w.terrain, grid);
  }
  return grid;
}

/** What else goes about on the island that has to do with it: the great wave, a twister and an avalanche. */
export type About = { tide?: Tide; gale?: Gale; slip?: Slip };
/** Counts the ticks round a twister, and those it is thrown off for after that, in a wind of `v`. */
function reeled(reel: number, v: number) {
  if (v > REELS) return reel + 1 > ROUND ? -THROWN : reel + 1;
  if (reel > 0) return reel - 1;
  return reel < 0 ? reel + 1 : reel;
}
/**
 * The twister's wind where its cloth is, added to `air`, and how much of a hold it has on it, 0 to 1. It draws a
 * balloon round it, a good way out, and after a turn or two throws it off.
 */
function reels(w: World, q: Balloon, gale: Gale): number {
  const f = twisterOf(w, gale.id).at(gale.t, foot);
  const y = q.y + 8;
  const { v } = windAt(f, q.x, y, q.z, gust);
  q.reel = reeled(q.reel, v);
  if (v < 1) return 0;
  const lean = leanAt(y > f.y ? y - f.y : 0);
  const dx = q.x - f.x - f.lx * lean;
  const dz = q.z - f.z - f.lz * lean;
  const r = Math.sqrt(dx * dx + dz * dz) || 0.001;
  const x = dx / r;
  const z = dz / r;
  const outward = gust.x * x + gust.z * z;
  // Out past where it blows hardest, and once it has had its turn no longer inward at all.
  const out = (v > KEEPS ? (v - KEEPS) * SHIES : 0) + (q.reel < 0 ? OFF - (outward < 0 ? outward : 0) : 0);
  air.x += gust.x + x * out;
  air.z += gust.z + z * out;
  return v > 12 ? 1 : v / 12;
}

/** One tick of it, with the burner on, or its vent open, or neither. */
export function fly(w: World, was: Balloon, burn: boolean, vent: boolean, { tide, gale, slip }: About = {}): Balloon {
  const q = { ...was };
  const need = needs(q);
  const sea = waterAt(w, q.x, q.z, tide, true);
  /** How high its basket floats, if there is water under it. */
  const top = sea ? sea.y - DRAFT : -Infinity;
  q.on = 0;
  q.t++;
  if (q.fence) q.fence = closes(q.fence);
  heat(q, need, burn, vent);
  blowOver(q.winds, q.x, q.y + 1, q.z, w.w / 2, w.d / 2, air);
  const has = gale ? reels(w, q, gale) : 0;
  const swept = has > 0 && gust.v > REELS;
  let hold = HOLD + (SWEPT - HOLD) * has;
  const snow = slip ? slides(w, q, slip) : null;
  if (!gale) q.reel = 0;
  if (w.high && q.down) digOut(w, q);
  if (q.tied && !snow && !swept && staysTied(q, need, top)) {
    sways(q, air.x * hold * 0.5, air.z * hold * 0.5);
    return q;
  }
  q.tied = false;
  const over = q.heat - need;
  const afloat = q.y < top + 0.03 ? sea : null;
  lift(q, over, swept);
  if (q.off) drawOff(q);
  if (q.fence && !q.down && turnBack(q.fence, q, air) && hold < SEIZES) hold = SEIZES;
  const pullX = (air.x - q.vx) * hold;
  const pullZ = (air.z - q.vz) * hold;
  q.vx += pullX * TICK;
  q.vz += pullZ * TICK;
  if (afloat) carry(q, afloat, 2.2 * TICK);
  else if (q.down) grip(q, over);
  if (snow) carry(q, snow, 5 * TICK * (snow.deep < 1 ? snow.deep : 1));
  const stuckSideways = goAlong(w, q);
  const stuckUnder = goUp(w, q, top);
  jams(q, stuckSideways || stuckUnder, over);
  if (q.fence && !q.down) staysIn(w, q, q.fence);
  sways(q, pullX, pullZ);
  turns(q, has);
  return q;
}
/** Counts how long it has been stuck, though only while it would go on if it could. */
function jams(q: Balloon, stuck: boolean, over: number) {
  if (stuck && (!q.down || over > -0.03)) q.jam++;
  else if (!q.off) q.jam = Math.max(0, q.jam - 6);
}
/** What the burner puts into it, and what it loses. */
function heat(q: Balloon, need: number, burn: boolean, vent: boolean) {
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
}
/** The avalanche under it, if that is deep enough to take it along and still goes, or null. */
function slides(w: World, q: Balloon, slip: Slip) {
  const snow = snowAt(w, q.x, q.z, slip);
  if (!snow || snow.deep <= DEEP || q.y >= snow.y - 0.1) return null;
  return snow.vx * snow.vx + snow.vz * snow.vz > 0.4 ? snow : null;
}
/** Up out of what has set round it. */
function digOut(w: World, q: Balloon) {
  const up = under(w, q) - q.y;
  if (up > 0) q.y += up < FREES * TICK ? up : FREES * TICK;
}
/**
 * Somebody sees to it that it stands there ready, till someone gets in. It pulls at its ropes, and they are let go of
 * as it has the heat to go, or as the sea takes it.
 */
function staysTied(q: Balloon, need: number, top: number) {
  if (!q.load && q.heat < need - WARM) q.heat = need - WARM;
  return q.heat < need + 0.012 && top < q.y + 0.25;
}
/** How much faster it goes up, or slower: `over` is how much hotter it is than it needs to be. */
function lift(q: Balloon, over: number, swept: boolean) {
  const gusts = q.down ? 0 : q.winds[GUSTY] * (wave(q.t, 193) + wave(q.t, 311)) * 0.55;
  q.vy += (limit(over, -DOWN, UP) * LIFT - q.vy * Math.abs(q.vy) * DRAG + gusts) * TICK;
  if (swept) {
    const up = gust.y * RAISED;
    q.vy += (up > RAISES ? RAISES : up) * TICK;
  }
  // Something in its way, with the wind still in it: up and over.
  if (q.jam > RIDES && q.vy < 1.4) q.vy += 2.4 * TICK;
}
/** Has the wind blow the other way for it, and not too hard. */
function drawOff(q: Balloon) {
  q.off--;
  const v = Math.sqrt(air.x * air.x + air.z * air.z) || 1;
  air.x *= -BACK / v;
  air.z *= -BACK / v;
}
/** How hard it sits on the ground says how hard that holds it. */
function grip(q: Balloon, over: number) {
  const v = Math.sqrt(q.vx * q.vx + q.vz * q.vz);
  const holds = GRIP * limit(-over / 0.16 + 0.15, 0, 1) * TICK;
  const left = v > holds ? (v - holds) / v : 0;
  q.vx *= left;
  q.vz *= left;
}
function carry(q: Balloon, flow: { vx: number; vz: number }, share: number) {
  q.vx += (flow.vx - q.vx) * share;
  q.vz += (flow.vz - q.vz) * share;
}
/** Whether it got less far than it meant to. */
const stopped = (went: number, meant: number) => went - meant > 1e-6 || went - meant < -1e-6;
/** Goes as far as it can along x and z, no further than the edge of the field, and whether something stopped it. */
function goAlong(w: World, q: Balloon) {
  const edgeX = w.w / 2 - EDGE;
  const edgeZ = w.d / 2 - EDGE;
  const byX = limit(q.x + q.vx * TICK, -edgeX, edgeX) - q.x;
  const byZ = limit(q.z + q.vz * TICK, -edgeZ, edgeZ) - q.z;
  const wentX = goes(w, q, 0, byX);
  const stuckX = stopped(wentX, byX);
  if (stuckX) q.vx *= -0.2;
  q.x += wentX;
  const wentZ = goes(w, q, 2, byZ);
  const stuckZ = stopped(wentZ, byZ);
  if (stuckZ) q.vz *= -0.2;
  q.z += wentZ;
  return stuckX || stuckZ;
}
/**
 * Keeps it inside the ring. Nothing in its way stops that, as the ring doesn't wait: it is pulled through, and up over
 * the ground.
 */
function staysIn(w: World, q: Balloon, fence: Fence) {
  const by = putBack(fence, q);
  if (!by) return;
  const x = q.x + by.x;
  const z = q.z + by.z;
  const isHeld = stopped(goes(w, q, 0, by.x), by.x) || stopped(goes(w, q, 2, by.z), by.z);
  q.x = x;
  q.z = z;
  if (!isHeld) return;
  const ground = under(w, q);
  if (q.y < ground) q.y = ground;
  q.jam = Math.max(q.jam, FREE + 30);
}
/** Goes up or down as far as it can, and whether something over it stopped it. */
function goUp(w: World, q: Balloon, top: number) {
  let by = q.vy * TICK;
  // Water comes up under it.
  if (q.y + by < top) by = Math.min(top - q.y, 12 * TICK);
  let went = goes(w, q, 1, by);
  const lands = (by < 0 && went > by + 1e-7) || q.y + went <= top + 0.02;
  if (q.jam > FREE) {
    const ground = under(w, q);
    if (q.y + went < ground) went = ground - q.y;
  }
  q.y += went;
  if (lands) {
    land(q);
    return false;
  }
  const caught = by > 0 && went < by - 1e-7;
  if (caught) {
    q.vy = 0;
    if (q.jam > RIDES && !q.off) q.off = DRAWS;
  }
  q.down = q.down && went < 0.002 && q.vy < 0.12;
  return caught;
}
/** Down for good, or up again if it came down hard. */
function land(q: Balloon) {
  if (q.down || q.vy >= -HARD) {
    q.vy = 0;
    q.down = true;
    return;
  }
  q.vy *= -BOUNCE;
  // The basket stops and the rest goes on: over it leans.
  q.wx += q.vx * 0.1;
  q.wz += q.vz * 0.1;
  q.vx *= 0.72;
  q.vz *= 0.72;
}
/** Slowly round one way and the other, or fast in a twister. */
function turns(q: Balloon, has: number) {
  const spin = q.down ? 0 : 0.075 * wave(q.t + q.id * 997, 2903) + SPINS * has * has;
  q.turn += (spin - q.turn) * 0.5 * TICK;
  const by = q.turn * TICK;
  const c = q.c - q.s * by;
  const s = q.s + q.c * by;
  const l = Math.sqrt(c * c + s * s);
  q.c = c / l;
  q.s = s / l;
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
    q.ax = limit(q.ax, -LEAN, LEAN);
    q.wx = 0;
  }
  if (q.az > LEAN || q.az < -LEAN) {
    q.az = limit(q.az, -LEAN, LEAN);
    q.wz = 0;
  }
}
