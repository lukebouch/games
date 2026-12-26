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
export const AHEAD = 4.5;
/**
 * How far from its middle the wind is strongest, at the ground and for every metre up, how strong, and where there is
 * no more of it. In metres, and metres a second.
 */
export const CORE = 6.5;
export const WIDENS = 0.11;
export const BLOWS = 33;
export const ENDS = 92;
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
const lim = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** From 0 to 1 between two times, starting and stopping gently. */
export const ease = (v: number, from: number, to: number) => {
  const u = lim((v - from) / (to - from), 0, 1);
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
  private readonly px: Float64Array;
  private readonly py: Float64Array;
  private readonly pz: Float64Array;
  private readonly wet: Uint8Array;
  constructor(w: World, id: number) {
    this.id = id;
    const rnd = numbers(id);
    const n = LEGS;
    const xs: number[] = [];
    const zs: number[] = [];
    this.size = 0.88 + rnd() * 0.3;
    // It comes in off the sea or up out of a field, by which side is all in the number, and makes for somewhere on the
    // island, never straight.
    const side = Math.floor(rnd() * 4);
    const along = rnd() * 1.3 - 0.65;
    const out = 0.5 + rnd() * 0.62;
    const hw = w.w / 2;
    const hd = w.d / 2;
    let x = side === 0 ? -hw * out : side === 1 ? hw * out : hw * along;
    let z = side === 2 ? -hd * out : side === 3 ? hd * out : hd * along;
    const ax = hw * (rnd() - 0.5) * 0.9;
    const az = hd * (rnd() - 0.5) * 0.9;
    let dx = ax - x;
    let dz = az - z;
    let l = Math.sqrt(dx * dx + dz * dz) || 1;
    dx /= l;
    dz /= l;
    let bend = 0;
    for (let i = 0; i < n; i++) {
      xs.push(x);
      zs.push(z);
      bend = lim(bend * 0.4 + (rnd() - 0.5) * 2 * BENDS, -BENDS, BENDS);
      // A turn by numbers alone: twice the arctangent of `q`, without an arctangent.
      const q = bend;
      const m = 1 + q * q;
      const c = (1 - q * q) / m;
      const s = (2 * q) / m;
      const tx = dx * c - dz * s;
      const tz = dx * s + dz * c;
      dx = tx;
      dz = tz;
      // Far out it is drawn back in over the land.
      const far = Math.sqrt((x / hw) * (x / hw) + (z / hd) * (z / hd));
      if (far > 0.75) {
        const back = (far - 0.75) * 1.6;
        const r = Math.sqrt(x * x + z * z) || 1;
        dx -= (x / r) * back;
        dz -= (z / r) * back;
        l = Math.sqrt(dx * dx + dz * dz) || 1;
        dx /= l;
        dz /= l;
      }
      const go = SLOW + (FAST - SLOW) * (0.25 + 0.75 * rnd());
      x += dx * go;
      z += dz * go;
    }
    const all = Math.ceil((LASTS + AHEAD) / TICK / EACH) + 2;
    const sea = seaOf(w);
    this.px = new Float64Array(all);
    this.py = new Float64Array(all);
    this.pz = new Float64Array(all);
    this.wet = new Uint8Array(all);
    for (let j = 0; j < all; j++) {
      const at = (j * EACH * TICK) / LEG + 1;
      const i = Math.min(n - 3, Math.floor(at));
      const u = at - i;
      const v = 1 - u;
      const a = (v * v * v) / 6;
      const b = (3 * u * u * u - 6 * u * u + 4) / 6;
      const c = (3 * v * v * v - 6 * v * v + 4) / 6;
      const d = (u * u * u) / 6;
      const x = (this.px[j] = a * xs[i - 1] + b * xs[i] + c * xs[i + 1] + d * xs[i + 2]);
      const z = (this.pz[j] = a * zs[i - 1] + b * zs[i] + c * zs[i + 1] + d * zs[i + 2]);
      let y = 0;
      let deep = 0;
      for (let p = -1; p <= 1; p++) {
        for (let q = -1; q <= 1; q++) {
          const gx = x + p * 6;
          const gz = z + q * 6;
          const off = gx < -hw || gz < -hd || gx >= hw || gz >= hd;
          const g = off ? sea - 1 : groundAt(w, gx, gz);
          if (g < sea - 0.3) deep++;
          y += (g < sea ? sea : g) / 9;
        }
      }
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
    const n = this.px.length;
    const read = (l: Float64Array, u: number) => {
      const j = lim(u / EACH, 0, n - 1.001);
      const i = Math.floor(j);
      const f = j - i;
      return l[i] + (l[i + 1] - l[i]) * f;
    };
    const on = t + AHEAD / TICK;
    o.x = read(this.px, t);
    o.y = read(this.py, t);
    o.z = read(this.pz, t);
    o.lx = read(this.px, on) - o.x;
    o.lz = read(this.pz, on) - o.z;
    o.down = ease(s, REACHES, TOUCHES) * (1 - 0.7 * ease(s, FAILS + 4, LASTS));
    o.force = ease(s, TOUCHES - 4, TOUCHES + 3) * (1 - ease(s, FAILS, LASTS - 3));
    // It thickens for a while after it touches, and draws out to a rope before it goes.
    o.wide = this.size * (0.62 + 0.38 * ease(s, TOUCHES, TOUCHES + 16)) * (1 - 0.72 * ease(s, FAILS - 6, LASTS - 2));
    o.wet = !!this.wet[Math.floor(lim(t / EACH, 0, n - 1))];
    return o;
  }
}
/**
 * How far along its lean it is at a height, as a share of it: upright at the foot, and bending over more the higher it
 * goes.
 */
export const leanAt = (up: number) => {
  const u = lim(up / (CLOUD - 10), 0, 1);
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
  const whole = f.force * lim((ENDS - r) / 45, 0, 1) * lim((CLOUD - up) / 25, 0, 1);
  // Fastest at the edge of the core, and from there out it falls off as the distance grows (Kaufmann 1962).
  const round = ((BLOWS * 2 * q) / (1 + q * q)) * whole;
  const d = r > 0.001 ? r : 0.001;
  const ux = dx / d;
  const uz = dz / d;
  const inward = round * DRAWS * lim(1 - up / TURNS, -0.7, 1) * (q < 1 ? q : 1);
  const off = (r - core) / (core * 0.75 + 2);
  o.x = -uz * round - ux * inward;
  o.z = ux * round - uz * inward;
  o.y = ((LIFTS * whole) / (1 + off * off)) * lim(up / 3 + 0.35, 0, 1) * lim(q * 1.8, 0, 1);
  o.v = Math.sqrt(o.x * o.x + o.y * o.y + o.z * o.z);
  return o;
}
const blown: Wind = { x: 0, y: 0, z: 0, v: 0 };
/** Paint goes round in it too: a tick of the wind on something that flies, with the foot as given. */
export function bends(f: Foot, b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }) {
  const o = windAt(f, b.x, b.y, b.z, blown);
  if (o.v < 4) return;
  const e = lim(o.v * 0.0026, 0, 0.085);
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
