// The twister: where its foot is at any tick, how it leans, and which way and how hard the wind blows anywhere round
// it. Everything goes by this: people, whatever flies, paint, what is carried off, and how it is drawn.
// It all follows from one number and the lie of the land, with nothing in it but + - * / and Math.sqrt, so the server
// and every browser have the very same wind.
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { seaOf } from '../wave/bed.ts';
import { bareOf } from './great.ts';

/** For whoever is about while there is one: which it is, and how many ticks ago the cloud began to turn. */
export type Gale = { readonly id: number; readonly t: number };

/**
 * Seconds from when the cloud begins to turn until the funnel starts to come down out of it, until it touches, until it
 * begins to draw up again, and until there is nothing left of it.
 */
export const REACHES = 9;
export const TOUCHES = 21;
export const FAILS = 112;
export const LASTS = 128;
/** How high over the sea the cloud is that it hangs from, in metres. */
export const CLOUD = 132;
/** Seconds its top is ahead of its foot, which is why it leans the way it goes. */
const AHEAD = 4.5;
/**
 * How far from its middle the wind is strongest, at the ground and for every metre up, how strong, and where there is
 * no more of it. In metres, and metres a second.
 */
export const CORE = 6.5;
export const WIDENS = 0.11;
const BLOWS = 33;
const ENDS = 92;
/**
 * How much of its strength goes inward along the ground, how high up that has turned to outward, and how hard it lifts
 * round the core.
 */
const DRAWS = 0.42;
const TURNS = 26;
const LIFTS = 21;

/**
 * Seconds between the places it is steered by, and how many of them there are. It goes from one to the next in a curve
 * that never kinks.
 */
const LEG = 7;
const LEGS = Math.ceil(LASTS / LEG) + 5;
/** How far it goes in a leg, in metres, at the least and the most, and by how much it may turn from one to the next. */
const SLOW = 14;
const FAST = 56;
const BENDS = 0.5;
/** Ticks between the places that are worked out along it. */
const EACH = 10;

/** Numbers from 0 to 1 that look random and are the same for the same seed. */
export function numbers(seed: number) {
  let n = seed | 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const limited = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** From 0 to 1 between two times, starting and stopping gently. */
export const ease = (v: number, from: number, to: number) => {
  const u = limited((v - from) / (to - from), 0, 1);
  return u * u * (3 - 2 * u);
};

export type Foot = {
  x: number;
  /** The ground or the sea under it. */ y: number;
  z: number;
  /** How far ahead its top is. */ lx: number;
  lz: number;
  /** How far down the funnel has come, 0 to 1, how hard it blows, 0 to 1, and how thick it is, as a share of its best. */ down: number;
  force: number;
  wide: number;
  /** Whether its foot is in the sea. */ wet: boolean;
};
export type Wind = { x: number; y: number; z: number; /** All of it together, in metres a second. */ v: number };

export class Twister {
  readonly id: number;
  /** As a share of the usual. */ readonly size: number;
  /** Where its foot is every EACH ticks, and whether that is in the sea. */
  private readonly px: Float64Array;
  private readonly py: Float64Array;
  private readonly pz: Float64Array;
  private readonly wet: Uint8Array;
  constructor(w: World, id: number) {
    this.id = id;
    const rnd = numbers(id);
    this.size = 0.88 + rnd() * 0.3;
    const way = steered(w, rnd);
    const all = Math.ceil((LASTS + AHEAD) / TICK / EACH) + 2;
    this.px = new Float64Array(all);
    this.py = new Float64Array(all);
    this.pz = new Float64Array(all);
    this.wet = new Uint8Array(all);
    const sea = seaOf(w);
    for (let j = 0; j < all; j++) {
      const at = (j * EACH * TICK) / LEG + 1;
      const i = Math.min(LEGS - 3, Math.floor(at));
      const x = (this.px[j] = curved(way.x, i, at - i));
      const z = (this.pz[j] = curved(way.z, i, at - i));
      const { y, deep } = levelRound(w, sea, x, z);
      this.py[j] = y;
      this.wet[j] = deep > 5 ? 1 : 0;
    }
    // It goes up a cliff in a second or two, not in a tick.
    for (let pass = 0; pass < 3; pass++) {
      const was = this.py.slice();
      for (let j = 1; j < all - 1; j++) this.py[j] = (was[j - 1] + was[j] * 2 + was[j + 1]) / 4;
    }
  }
  /** Where its foot is, `t` ticks in, which may be a fraction, into `o`. */
  at(t: number, o: Foot): Foot {
    const s = t * TICK;
    const on = t + AHEAD / TICK;
    o.x = between(this.px, t);
    o.y = between(this.py, t);
    o.z = between(this.pz, t);
    o.lx = between(this.px, on) - o.x;
    o.lz = between(this.pz, on) - o.z;
    o.down = ease(s, REACHES, TOUCHES) * (1 - 0.7 * ease(s, FAILS + 4, LASTS));
    o.force = ease(s, TOUCHES - 4, TOUCHES + 3) * (1 - ease(s, FAILS, LASTS - 3));
    // It thickens for a while after it touches, and draws out to a rope before it goes.
    o.wide = this.size * (0.62 + 0.38 * ease(s, TOUCHES, TOUCHES + 16)) * (1 - 0.72 * ease(s, FAILS - 6, LASTS - 2));
    o.wet = !!this.wet[Math.floor(limited(t / EACH, 0, this.px.length - 1))];
    return o;
  }
}

/** The places it is steered by, one for each leg. */
function steered(w: World, rnd: () => number): { x: number[]; z: number[] } {
  const halfW = w.w / 2;
  const halfD = w.d / 2;
  const way: { x: number[]; z: number[] } = { x: [], z: [] };
  let { x, z } = edge(rnd, halfW, halfD);
  let dx = halfW * (rnd() - 0.5) * 0.9 - x;
  let dz = halfD * (rnd() - 0.5) * 0.9 - z;
  let long = Math.sqrt(dx * dx + dz * dz) || 1;
  dx /= long;
  dz /= long;
  let bend = 0;
  for (let i = 0; i < LEGS; i++) {
    way.x.push(x);
    way.z.push(z);
    bend = limited(bend * 0.4 + (rnd() - 0.5) * 2 * BENDS, -BENDS, BENDS);
    // A turn by numbers alone: twice the arctangent of `bend`, without an arctangent.
    const m = 1 + bend * bend;
    const cos = (1 - bend * bend) / m;
    const sin = (2 * bend) / m;
    const tx = dx * cos - dz * sin;
    const tz = dx * sin + dz * cos;
    dx = tx;
    dz = tz;
    // Far out it is drawn back in over the land.
    const far = Math.sqrt((x / halfW) * (x / halfW) + (z / halfD) * (z / halfD));
    if (far > 0.75) {
      const back = (far - 0.75) * 1.6;
      const r = Math.sqrt(x * x + z * z) || 1;
      dx -= (x / r) * back;
      dz -= (z / r) * back;
      long = Math.sqrt(dx * dx + dz * dz) || 1;
      dx /= long;
      dz /= long;
    }
    const go = SLOW + (FAST - SLOW) * (0.25 + 0.75 * rnd());
    x += dx * go;
    z += dz * go;
  }
  return way;
}
/**
 * Where it begins: off one of the four sides, out at sea or up out of a field. From there it makes for somewhere on the
 * island, never straight.
 */
function edge(rnd: () => number, halfW: number, halfD: number) {
  const side = Math.floor(rnd() * 4);
  const along = rnd() * 1.3 - 0.65;
  const out = 0.5 + rnd() * 0.62;
  if (side === 0) return { x: -halfW * out, z: halfD * along };
  if (side === 1) return { x: halfW * out, z: halfD * along };
  if (side === 2) return { x: halfW * along, z: -halfD * out };
  return { x: halfW * along, z: halfD * out };
}
/** Between the places at `i` and after it, `u` of the way, on a curve that the ones on either side draw it towards. */
function curved(l: readonly number[], i: number, u: number) {
  const v = 1 - u;
  const a = (v * v * v) / 6;
  const b = (3 * u * u * u - 6 * u * u + 4) / 6;
  const c = (3 * v * v * v - 6 * v * v + 4) / 6;
  const d = (u * u * u) / 6;
  return a * l[i - 1] + b * l[i] + c * l[i + 1] + d * l[i + 2];
}
/** How high the ground or the sea is round a spot, on the whole, and at how many of nine places it is the sea. */
function levelRound(w: World, sea: number, x: number, z: number) {
  const halfW = w.w / 2;
  const halfD = w.d / 2;
  let y = 0;
  let deep = 0;
  for (let p = -1; p <= 1; p++) {
    for (let q = -1; q <= 1; q++) {
      const gx = x + p * 6;
      const gz = z + q * 6;
      const off = gx < -halfW || gz < -halfD || gx >= halfW || gz >= halfD;
      const g = off ? sea - 1 : groundAt(w, gx, gz);
      if (g < sea - 0.3) deep++;
      y += (g < sea ? sea : g) / 9;
    }
  }
  return { y, deep };
}
/** What a list that has a number for every EACH ticks has for a tick, which may be a fraction. */
function between(l: Float64Array, t: number) {
  const j = limited(t / EACH, 0, l.length - 1.001);
  const i = Math.floor(j);
  return l[i] + (l[i + 1] - l[i]) * (j - i);
}
/**
 * How far along its lean it is at a height, as a share of it: upright at the foot, and bending over more the higher it
 * goes.
 */
export const leanAt = (up: number) => {
  const u = limited(up / (CLOUD - 10), 0, 1);
  return u * (0.35 + 0.65 * u);
};

/**
 * The wind at a spot, with the foot as given, into `o`: round it, in along the ground and out again higher up, and up.
 * In the very middle there is next to none.
 */
export function windAt(f: Foot, x: number, y: number, z: number, o: Wind): Wind {
  o.x = o.y = o.z = o.v = 0;
  if (f.force <= 0) return o;
  const up = y > f.y ? y - f.y : 0;
  const k = leanAt(up);
  const dx = x - f.x - f.lx * k;
  const dz = z - f.z - f.lz * k;
  const r2 = dx * dx + dz * dz;
  if (r2 >= ENDS * ENDS || up > CLOUD) return o;
  const r = Math.sqrt(r2);
  const core = (CORE + WIDENS * up) * f.wide;
  const q = r / core;
  const whole = f.force * limited((ENDS - r) / 45, 0, 1) * limited((CLOUD - up) / 25, 0, 1);
  // Fastest at the edge of the core, and from there out it falls off as the distance grows (Kaufmann 1962).
  const round = ((BLOWS * 2 * q) / (1 + q * q)) * whole;
  const d = r > 0.001 ? r : 0.001;
  const ux = dx / d;
  const uz = dz / d;
  const inward = round * DRAWS * limited(1 - up / TURNS, -0.7, 1) * (q < 1 ? q : 1);
  const off = (r - core) / (core * 0.75 + 2);
  o.x = -uz * round - ux * inward;
  o.z = ux * round - uz * inward;
  o.y = ((LIFTS * whole) / (1 + off * off)) * limited(up / 3 + 0.35, 0, 1) * limited(q * 1.8, 0, 1);
  o.v = Math.sqrt(o.x * o.x + o.y * o.y + o.z * o.z);
  return o;
}
const blown: Wind = { x: 0, y: 0, z: 0, v: 0 };
/** Paint goes round in it too: a tick of the wind on something that flies, with the foot as given. */
export function bends(f: Foot, b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }) {
  const o = windAt(f, b.x, b.y, b.z, blown);
  if (o.v < 4) return;
  const e = limited(o.v * 0.0026, 0, 0.085);
  b.vx += (o.x - b.vx) * e;
  b.vy += (o.y - b.vy) * e;
  b.vz += (o.z - b.vz) * e;
}
export const newFoot = (): Foot => ({ x: 0, y: 0, z: 0, lx: 0, lz: 0, down: 0, force: 0, wide: 1, wet: false });
export const newWind = (): Wind => ({ x: 0, y: 0, z: 0, v: 0 });

/** By the lie of the land, which is one and the same however many matches put things of their own on it. */
const twisters = new WeakMap<World['terrain'], Map<number, Twister>>();
const MOST = 24;
export function twisterOf(at: World, id: number): Twister {
  const w = bareOf(at);
  let all = twisters.get(w.terrain);
  if (!all) twisters.set(w.terrain, (all = new Map()));
  let t = all.get(id);
  if (!t) {
    all.set(id, (t = new Twister(w, id)));
    if (all.size > MOST) all.delete(all.keys().next().value!);
  }
  return t;
}
