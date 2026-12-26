// Where there is to get to on Splashdown's island other than on foot, and whether the way is clear: swimming, under
// water or on top of it, and along its rides. For the scripts that lay it out and the test that guards it.
import { type Nav, nodeAt } from '../../engine/nav.ts';
import { AFLOAT, airy, groundAt, overlaps, waterAt, type Mark, type World } from '../../engine/world.ts';
import { ridesOf } from '../../games/splashdown/rides/lines.ts';

export type Spot = { x: number; y: number; z: number };
/**
 * How far over the floor each end of a zip line's cable is, how far under it hang the feet of whoever is on it, and how
 * far it sags for each metre it goes (rides/lines.ts).
 */
export const ENDS = 2.6;
export const HANG = 2.25;
export const SAG = 0.032;
/** How hard a cannon's shot is pulled down. */
const PULL = 14;
/** The feet of somebody on a zip line, `u` of the way from one end to the other. */
export function hanging(a: Spot, b: Spot, u: number): Spot {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const sag = Math.min(SAG * l, Math.abs(a.y - b.y) * 0.22);
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u - 4 * sag * u * (1 - u) + ENDS - HANG,
    z: a.z + (b.z - a.z) * u,
  };
}
/**
 * What is in the way of a zip line: each spot along it, a metre apart, without `spare` metres to either side of whoever
 * hangs from it, under their feet and over the cable. Less is asked near its ends, where there is a tower and a floor.
 */
export function snags(w: World, a: Spot, b: Spot, spare = 2): Spot[] {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const out: Spot[] = [];
  for (let d = 3; d < l - 2; d++) {
    const p = hanging(a, b, d / l);
    const near = Math.min(d - 3, l - 2 - d);
    const by = Math.min(spare, 0.45 + near * 0.12);
    const under = Math.min(spare, near * 0.16);
    const over = HANG + Math.min(0.6, near * 0.1);
    if (overlaps(w, p.x - by, p.y - under, p.z - by, p.x + by, p.y + over, p.z + by)) out.push(p);
  }
  return out;
}
/**
 * The same of a shot from a cannon, which goes over a height and comes down (rides/lines.ts), a tenth of a second
 * apart. Its way out of the barrel and its last two metres are let off.
 */
export function arc(a: Spot, b: Spot) {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const top = Math.max(a.y, b.y) + 24 + 0.2 * l;
  const up = Math.sqrt(2 * PULL * (top - a.y));
  const t = up / PULL + Math.sqrt((2 * (top - b.y)) / PULL);
  const out: Spot[] = [];
  for (let s = 0; s < t; s += 0.1)
    out.push({ x: a.x + ((b.x - a.x) * s) / t, y: a.y + up * s - (PULL * s * s) / 2, z: a.z + ((b.z - a.z) * s) / t });
  return out;
}
export const missed = (w: World, a: Spot, b: Spot) =>
  arc(a, b)
    .filter((p, i, all) => (p.y > a.y + 5 && i < all.length / 2) || (i >= all.length / 2 && p.y > b.y + 2))
    .filter(p => overlaps(w, p.x - 0.8, p.y - 0.8, p.z - 0.8, p.x + 0.8, p.y + 2.3, p.z + 0.8));

/**
 * Everywhere that can be swum to in deep water, metre by metre, from anywhere that nav says can be walked to: on top of
 * the sea, down in it, and up into rooms of air.
 */
export class Swum {
  readonly w: World;
  readonly low: number;
  readonly high: number;
  private readonly seen: Uint8Array;
  private readonly n: number;
  constructor(w: World) {
    this.w = w;
    const deep = w.water.filter(q => q.deep);
    this.high = Math.max(...deep.map(q => q.y));
    this.low = Math.floor(w.terrain.h.reduce((a, b) => Math.min(a, b))) - 1;
    this.n = Math.ceil(this.high) - this.low + 1;
    this.seen = new Uint8Array(w.w * w.d * this.n);
    const sea = new Uint8Array(w.w * w.d);
    for (const q of deep) {
      for (let z = q.z0; z < q.z1; z++) {
        for (let x = q.x0; x < q.x1; x++) {
          const c = (z + w.d / 2) * w.w + x + w.w / 2;
          if (w.terrain.h[c] < q.y - AFLOAT) sea[c] = 1;
        }
      }
    }
    const queue: number[] = [];
    const put = (c: number, k: number) => {
      if (k < 0 || k >= this.n || !sea[c]) return;
      const i = c * this.n + k;
      if (!this.seen[i] && this.open(c, k)) {
        this.seen[i] = 1;
        queue.push(i);
      }
    };
    // Every bit of the sea's face joins up, so it starts all over it.
    for (let c = 0; c < sea.length; c++) {
      if (sea[c]) put(c, Math.floor(this.high - 0.7) - this.low);
    }
    while (queue.length) {
      const i = queue.pop()!;
      const c = Math.floor(i / this.n);
      const k = i % this.n;
      const x = c % w.w;
      put(c, k - 1);
      put(c, k + 1);
      if (x > 0) put(c - 1, k);
      if (x < w.w - 1) put(c + 1, k);
      if (c >= w.w) put(c - w.w, k);
      if (c + w.w < sea.length) put(c + w.w, k);
    }
  }
  /** Room for somebody swimming along, in the middle of that cubic metre. */
  private open(c: number, k: number) {
    const { w } = this;
    const x = (c % w.w) - w.w / 2 + 0.5;
    const z = Math.floor(c / w.w) - w.d / 2 + 0.5;
    const y = this.low + k;
    return w.terrain.h[c] <= y + 0.5 && !overlaps(w, x - 0.35, y + 0.3, z - 0.35, x + 0.35, y + 0.95, z + 0.35);
  }
  /** Whether somebody can swim within `r` metres of it. */
  near(x: number, y: number, z: number, r = 1.5) {
    const { w } = this;
    for (let a = Math.floor(x - r); a <= x + r; a++) {
      for (let b = Math.floor(z - r); b <= z + r; b++) {
        for (
          let k = Math.max(0, Math.floor(y - r) - this.low);
          k <= Math.min(this.n - 1, Math.floor(y + r) - this.low);
          k++
        ) {
          if (a < -w.w / 2 || b < -w.d / 2 || a >= w.w / 2 || b >= w.d / 2) continue;
          if (
            this.seen[((b + w.d / 2) * w.w + a + w.w / 2) * this.n + k] &&
            Math.hypot(a + 0.5 - x, b + 0.5 - z, this.low + k + 0.5 - y) <= r + 0.5
          )
            return true;
        }
      }
    }
    return false;
  }
}
/** Places to stand that somebody can climb out of deep water onto, up a ladder too. */
export function shores(w: World, nav: Nav): number[] {
  const out: number[] = [];
  const top = w.water.filter(q => q.deep).reduce((y, q) => Math.max(y, q.y), -Infinity);
  for (const l of w.ladders) {
    const x = (l.x0 + l.x1) / 2;
    const z = (l.z0 + l.z1) / 2;
    if (l.y0 > top + 0.4 || l.y1 < top || waterAt(w, x, top - 0.3, z) === undefined) continue;
    const q = footing(nav, { x, y: l.y1, z }, 1.8);
    if (q >= 0) out.push(q);
  }
  for (let i = 0; i < nav.x.length; i++) {
    if (nav.y[i] > top + 0.7 || nav.y[i] < top - AFLOAT - 0.1 || nav.low[i]) continue;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = nav.x[i] + a;
      const z = nav.z[i] + b;
      const g = groundAt(w, x, z);
      if (
        g < top - AFLOAT &&
        waterAt(w, x, top - 0.1, z) !== undefined &&
        !overlaps(w, x - 0.3, top - 0.9, z - 0.3, x + 0.3, top + 1, z + 0.3)
      ) {
        out.push(i);
        break;
      }
    }
  }
  return out;
}
/** Somewhere to stand in the open near there, to start walking from. */
export function afoot(w: World, nav: Nav, p: { x: number; z: number }) {
  for (let r = 0; r <= 40; r += 0.5) {
    for (let a = 0; a < 6.28; a += 0.4) {
      const x = p.x + r * Math.cos(a);
      const z = p.z + r * Math.sin(a);
      const y = groundAt(w, x, z);
      const q = nodeAt(nav, x, y, z, 0.75);
      if (q >= 0 && !nav.off[q] && !nav.low[q] && !nav.wet[q] && Math.abs(nav.y[q] - y) < 0.1) return q;
    }
  }
  throw new Error(`Nowhere to stand near ${p.x}, ${p.z}`);
}
/** Somewhere to stand within `r` metres of there, as near as there is. */
export function footing(nav: Nav, p: Spot, r = 2.5, up = 1.2) {
  for (let d = 0; d <= r; d += 0.5) {
    for (let a = 0; a < 6.28; a += d ? 0.5 / d : 7) {
      const q = nodeAt(nav, p.x + d * Math.cos(a), p.y, p.z + d * Math.sin(a), up);
      if (q >= 0) return q;
    }
  }
  return -1;
}
/** Metres to the nearest breath: straight up to the face of the sea, a vent, or a room of air. */
export function breath(w: World, p: Spot, vents: readonly Mark[]) {
  if (airy(w, p.x, p.y, p.z)) return 0;
  let best = Math.max(0, (waterAt(w, p.x, p.y, p.z) ?? p.y) - p.y);
  for (const v of vents) best = Math.min(best, Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z));
  for (const a of w.airs ?? [])
    best = Math.min(
      best,
      Math.hypot(
        Math.max(a.x0 - p.x, 0, p.x - a.x1),
        Math.max(a.y0 - p.y, 0, p.y - a.y1),
        Math.max(a.z0 - p.z, 0, p.z - a.z1),
      ),
    );
  return best;
}

/**
 * Which ride goes through there, or sets people down there, if any does: nothing may be put, or come down on a
 * parachute, where people ride.
 */
export function rideAt(w: World, x: number, z: number): string | null {
  const { zips, cables, cannons, geysers, bounces } = ridesOf(w);
  const off = (a: number, b: number) => Math.hypot(a - x, b - z);
  for (const q of zips) {
    const d = Math.max(0, Math.min(q.l, (x - q.x0) * q.dx + (z - q.z0) * q.dz));
    if (off(q.x0 + q.dx * d, q.z0 + q.dz * d) < 5 || off(q.x1, q.z1) < 8) return `the line at ${q.x0}, ${q.z0}`;
  }
  for (const c of cables) {
    for (const t of c.tracks) {
      for (let i = 0; i < t.x.length; i++) {
        if (off(t.x[i], t.z[i]) < 5) return 'the cable car';
      }
    }
    if (c.pylons.some(p => off(p.x, p.z) < 7)) return 'a mast of the cable car';
  }
  for (const c of cannons) {
    if (off(c.at.x, c.at.z) < 7 || off(c.to.x, c.to.z) < 9) return `the cannon at ${c.at.x}, ${c.at.z}`;
    // Near its ends people are low enough to meet somebody standing there, or a crate on its way down.
    for (let i = 0, y = c.from.y, v = c.v.y; i < c.ticks; i++) {
      v -= 14 / 60;
      y += v / 60;
      if (y < groundAt(w, x, z) + 20 && off(c.from.x + (c.v.x * i) / 60, c.from.z + (c.v.z * i) / 60) < 4.5)
        return `the flight from ${c.at.x}, ${c.at.z}`;
    }
  }
  return [...geysers, ...bounces].some(g => off(g.x, g.z) < 6) ? 'a geyser or a mushroom' : null;
}
