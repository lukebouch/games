// A splash is one cartoon shape, all squares: a square body, a few fat fingers with blocks on the end, loose dots and, on walls, drips.
// It is drawn in big square pixels on a grid fixed to the world, to match the blocks everything else is made of.
// The shape is drawn on squares laid over the surface. Each square works out the shape for itself on the graphics card, from the seed,
// so `form` here and `SHAPE` below must agree. The squares only say where there is room for paint.
import { inside } from './bake.ts';
import { waterOnFace, type Box, type World } from './world.ts';

type Deco = (x: number, z: number) => Box[];
type Point = [number, number, number];
/** Only a mark we actually drew can stand in for the server's. A remote
 * ball can finish its flight locally without ever painting a surface. */
export function alreadyDrawn(prediction: Point | undefined, at: Point) {
  return prediction !== undefined && Math.hypot(prediction[0] - at[0], prediction[1] - at[1], prediction[2] - at[2]) < .4;
}

/** u runs across the wall, v up it (along z for a floor). */
export function plane(n: readonly number[]) {
  const ax = Math.abs(n[0]) > 0.5 ? 0 : Math.abs(n[1]) > 0.5 ? 1 : 2;
  return { ax, sign: n[ax] > 0 ? 1 : -1, u: ax === 0 ? 2 : 0, v: ax === 1 ? 2 : 1 };
}
export type Tile = { p: Point; w: number; h: number };
/** Where paint can go, and how far each of the two drips runs (0 for none). */
export type Mark = { tiles: Tile[]; drips: [number, number]; water?: number };

/** The same number from the same seed and index here and on the graphics card. */
export function roll(seed: number, i: number) {
  let h = (Math.imul(seed, 0x9e3779b1) + Math.imul(i, 0x85ebca77)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
/** Seeds stay exact as 32-bit floats. */
export const seedOf = (seed: number) => (seed >>> 0) & 0xffffff;

const TAU = Math.PI * 2;
type Circle = { x: number; y: number; r: number };
type Finger = { x: number; y: number; stem: number; tip: number };
export type Drip = { x: number; top: number; stem: number; ball: number; len: number; on: boolean };
export type Form = { R: number; core: [Circle, Circle]; fingers: Finger[]; dots: Circle[]; drips: [Drip, Drip] };

/** The shape before it lands. Mirrors `SHAPE`. */
export function form(seed: number): Form {
  const r = (i: number) => roll(seed, i);
  const R = 0.16 + 0.07 * r(0), ang = TAU * r(1), n = 3 + Math.floor(r(2) * 3);
  const fingers: Finger[] = [];
  for (let k = 0; k < n; k++) {
    const a = ang + TAU * (k + 0.3 * (r(3 + k) - 0.5)) / n, len = R * (1.2 + 0.6 * r(8 + k)), tip = R * (0.24 + 0.12 * r(13 + k));
    fingers.push({ x: Math.cos(a) * len, y: Math.sin(a) * len, stem: tip * 0.62, tip });
  }
  const m = 3 + Math.floor(r(20) * 3), dots: Circle[] = [];
  for (let j = 0; j < m; j++) {
    const a = ang + TAU * (j % n + 0.5 + 0.35 * (r(21 + j) - 0.5)) / n, d = R * (1.75 + 0.6 * r(26 + j) + (j >= n ? 0.55 : 0));
    dots.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: R * (0.14 + 0.12 * r(31 + j)) });
  }
  const off = ang + Math.PI / n;
  const core: [Circle, Circle] = [{ x: 0, y: 0, r: R }, { x: Math.cos(off) * R * 0.3, y: Math.sin(off) * R * 0.3, r: R * 0.82 }];
  const drip = (k: number): Drip => {
    const stem = R * (0.17 + 0.08 * r(42 + k));
    return { x: (k ? 1 : -1) * R * (0.1 + 0.45 * r(40 + k)), top: -R * 0.5, stem, ball: stem * 1.5, len: 0.1 + 0.32 * r(44 + k), on: r(46 + k) < (k ? 0.5 : 0.85) };
  };
  return { R, core, fingers, dots, drips: [drip(0), drip(1)] };
}

/** How far past 1 the pop and the drips overshoot before they settle. */
export const OVERSHOOT = 1.22;
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Paint comes in squares: a blob's "radius" is half its side, measured square-wise. */
const box = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y));
const circle = (x: number, y: number, c: Circle, r = c.r) => box(x - c.x, y - c.y) - r;
function capsule(x: number, y: number, ax: number, ay: number, bx: number, by: number, r: number) {
  const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, h = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return box(px - dx * h, py - dy * h) - r;
}
const BLEND = 0.04;
function body(f: Form, x: number, y: number) {
  let d = smin(circle(x, y, f.core[0]), circle(x, y, f.core[1]), BLEND);
  for (const g of f.fingers) d = smin(d, Math.min(capsule(x, y, 0, 0, g.x, g.y, g.stem), box(x - g.x, y - g.y) - g.tip), BLEND);
  return d;
}
function drip(d: Drip, len: number, x: number, y: number) {
  return smin(capsule(x, y, d.x, d.top, d.x, d.top - len, d.stem), circle(x, y, { x: d.x, y: d.top - len, r: d.ball }), BLEND);
}
/** How far from the edge of the settled shape, negative inside, with drips of the given lengths. */
export function distance(f: Form, x: number, y: number, drips: readonly number[]) {
  let d = body(f, x, y);
  f.drips.forEach((g, k) => { if (drips[k] > 0) d = smin(d, drip(g, drips[k], x, y), BLEND); });
  for (const c of f.dots) d = Math.min(d, circle(x, y, c));
  return d;
}
/** How far from the shine on the settled body, as in `SHAPE`. */
export function shine(f: Form, x: number, y: number) {
  const R = f.R, qx = x + 0.4 * R, qy = y - 0.36 * R, c = Math.SQRT1_2;
  const a = (Math.hypot((c * qx + c * qy) / 0.34, (c * qy - c * qx) / 0.16) - R) * 0.16;
  return Math.min(a, Math.hypot(x + 0.02 * R, y - 0.66 * R) - R * 0.1);
}
/** What fills each pixel of paint on your mask, row by row: 0 nothing, 1 paint, 2 its darker edge, 3 shine.
 * The same splashes as on the walls, in pixels as chunky as theirs, piled on until you can hardly see. */
export function maskSplash(seed: number, W: number, H: number, cover = 0.88) {
  const out = new Uint8Array(W * H), k0 = W * 1.5;
  let filled = 0;
  for (let i = 0; i < 40 && filled < W * H * cover; i++) {
    const f = form(seedOf(seed * 41 + i)), k = k0 * (i ? 0.75 + 0.3 * roll(seed, 100 + i) : 1.3);
    // The first lands about the middle; the rest on paint-free spots, so the gaps fill in.
    let x = W * (0.4 + 0.2 * roll(seed, 60)), y = H * (0.35 + 0.2 * roll(seed, 61));
    if (i) {
      const free: number[] = [];
      for (let p = 0; p < W * H; p++) if (!out[p]) free.push(p);
      const p = free[Math.floor(roll(seed, 200 + i) * free.length)];
      x = p % W + 0.5; y = Math.floor(p / W) + 0.5;
    }
    const drips = f.drips.map(d => (d.on ? d.len : 0)), reach = 3 * f.R * k + 1;
    for (let j = Math.max(0, Math.floor(y - reach)); j < Math.min(H, y + reach + 0.42 * k * OVERSHOOT); j++) for (let c = Math.max(0, Math.floor(x - reach)); c < Math.min(W, x + reach); c++) {
      const u = (c + 0.5 - x) / k, v = (y - j - 0.5) / k, d = distance(f, u, v, drips);
      if (d >= 0) continue;
      const o = j * W + c, edge = d > -0.75 / k;
      // Where it runs into paint already there, the two run together with no edge between.
      if (out[o] && edge) continue;
      if (!out[o]) filled++;
      out[o] = edge ? 2 : shine(f, u, v) < 0 ? 3 : 1;
    }
  }
  return out;
}
/** How far from the shape at its biggest, while it pops or a drip bounces. Negative inside. */
function biggest(f: Form, x: number, y: number) {
  let d = body(f, x / OVERSHOOT, y / OVERSHOOT) * OVERSHOOT;
  for (const c of f.dots) d = Math.min(d, circle(x, y, c, c.r * OVERSHOOT));
  return d;
}

/** Check all four corners and move the square out onto any trim that covers it. */
function place(w: World, deco: Deco, face: ReturnType<typeof plane>, p: Point, size: number) {
  const { ax, sign, u, v } = face, e = size * 0.49, at = p[ax];
  for (let i = 0; i < 4; i++) {
    const a = i & 1 ? e : -e, b = i & 2 ? e : -e;
    p[u] += a; p[v] += b;
    if (Math.abs(p[0]) > w.w / 2 || Math.abs(p[2]) > w.d / 2) return false;
    p[ax] = at - sign * 0.02;
    if (!inside(w, ...p)) return false;
    p[ax] = at + sign * 0.02;
    if (inside(w, ...p)) return false;
    p[ax] = at;
    p[u] -= a; p[v] -= b;
  }
  // The edge of one strip of trim can be completely covered by a broader
  // panel. Only reject a square if an edge still sticks out past its face.
  let edge = -Infinity;
  for (const b of deco(p[0], p[2])) {
    const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
    if (p[u] < lo[u] - e || p[u] > hi[u] + e || p[v] < lo[v] - e || p[v] > hi[v] + e) continue;
    const out = sign > 0 ? hi[ax] : lo[ax], back = sign > 0 ? lo[ax] : hi[ax];
    if ((out - p[ax]) * sign <= 0 || (back - p[ax]) * sign > 0.01) continue;
    if ((out - at) * sign > 0.2) return false;
    if (p[u] - e < lo[u] || p[u] + e > hi[u] || p[v] - e < lo[v] || p[v] + e > hi[v]) edge = Math.max(edge, out * sign);
    else p[ax] = out;
  }
  return p[ax] * sign >= edge;
}

/** The size of a pixel of paint, as in `SHAPE`. */
export const PX = 1 / 16;
/** Square size: two pixels. Paint stops this close to an edge at worst. */
export const CELL = 2 * PX;
/** On the grid of pixels. */
export const snap = (x: number) => Math.round(x / PX) * PX;
/** Seeded so a restored splash has the same outline and dried drips as the original. A fleck is a single square drop of that size.
 * The squares are merged into as few rectangles as cover them, to keep the paint light on the graphics card. */
export function splash(w: World, deco: Deco, seed: number, hit: readonly number[], n: readonly number[], fleck = 0): Mark {
  const m = squares(w, deco, seed, hit, n, fleck);
  return fleck ? m : { ...m, tiles: merge(m.tiles, plane(n)) };
}
/** Joins squares of one size on one face into rectangles covering exactly the same squares: along each row as far as it goes, then down while every square under it is there too. */
export function merge(tiles: readonly Tile[], face: ReturnType<typeof plane>): Tile[] {
  if (tiles.length < 2) return [...tiles];
  const { ax, u, v } = face, s = tiles[0].w, o = tiles[0].p;
  // Squares lifted onto trim sit at another depth, so merge each depth on its own.
  const grid = new Map<string, Tile>(), key = (d: number, i: number, j: number) => `${d},${i},${j}`;
  const at = tiles.map(t => [t.p[ax], Math.round((t.p[u] - o[u]) / s), Math.round((t.p[v] - o[v]) / s)] as const);
  at.forEach(([d, i, j], k) => grid.set(key(d, i, j), tiles[k]));
  at.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  const out: Tile[] = [];
  for (const [d, i0, j0] of at) {
    if (!grid.has(key(d, i0, j0))) continue;
    let i1 = i0, j1 = j0;
    while (grid.has(key(d, i1 + 1, j0))) i1++;
    for (;;) {
      let ok = true;
      for (let i = i0; i <= i1 && ok; i++) ok = grid.has(key(d, i, j1 + 1));
      if (!ok) break;
      j1++;
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid.delete(key(d, i, j));
    const p: Point = [o[0], o[1], o[2]];
    p[ax] = d; p[u] = o[u] + (i0 + i1) / 2 * s; p[v] = o[v] + (j0 + j1) / 2 * s;
    out.push({ p, w: (i1 - i0 + 1) * s, h: (j1 - j0 + 1) * s });
  }
  return out;
}
/** The splash as single squares, before `merge`. */
export function squares(w: World, deco: Deco, seed: number, hit: readonly number[], n: readonly number[], fleck = 0): Mark {
  const water = waterOnFace(w, hit, n);
  if (water !== undefined) return { water, tiles: [], drips: [0, 0] };
  const face = plane(n), { ax, u, v } = face, at = [...hit];
  at[u] = snap(at[u]); at[v] = snap(at[v]);
  const tiles: Tile[] = [], none: Mark = { tiles, drips: [0, 0] };
  const point = (x: number, y: number, size: number) => {
    const p: Point = [at[0], at[1], at[2]];
    p[u] += x; p[v] += y;
    return place(w, deco, face, p, size) ? p : null;
  };
  if (fleck) {
    // Pixels count when their middle is inside, so two by two covers any fleck a ball throws.
    const size = Math.ceil(fleck * OVERSHOOT / CELL) * CELL, p = point(0, 0, size);
    if (p) tiles.push({ p, w: size, h: size });
    return none;
  }
  const f = form(seedOf(seed)), s = CELL, reach = (s + PX) * Math.SQRT1_2 + 0.005;
  const cells = new Map<number, Point | null>();
  const cell = (i: number, j: number) => {
    const k = (i + 64) * 256 + j + 128;
    if (!cells.has(k)) cells.set(k, point(i * s, j * s, s));
    return cells.get(k)!;
  };
  let extent = 0;
  for (const g of f.fingers) extent = Math.max(extent, Math.hypot(g.x, g.y) + g.tip);
  for (const c of f.dots) extent = Math.max(extent, Math.hypot(c.x, c.y) + c.r);
  const N = Math.ceil(extent * OVERSHOOT / s);
  const keep = new Set<number>();
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    if (biggest(f, i * s, j * s) < reach && cell(i, j)) keep.add((i + 64) * 256 + j + 128);
  }
  const drips: [number, number] = [0, 0];
  // Follow the wall down, the full width of the drip. Stop at the first gap, ledge or change of trim.
  if (ax !== 1) f.drips.forEach((d, k) => {
    if (!d.on) return;
    const i0 = Math.round((d.x - d.ball) / s), i1 = Math.round((d.x + d.ball) / s), j0 = Math.round(d.top / s);
    const depth = cell(Math.round(d.x / s), j0)?.[ax];
    if (depth === undefined) return;
    let j = j0;
    for (; j > j0 - 12; j--) {
      let ok = true;
      for (let i = i0; i <= i1 && ok; i++) ok = cell(i, j)?.[ax] === depth;
      if (!ok) break;
    }
    const room = d.top - (j + 0.5) * s, len = Math.min(d.len, (room - d.ball * 1.05) / OVERSHOOT);
    if (len < 0.05) return;
    drips[k] = len;
    for (let jj = j0; jj > j; jj--) for (let i = i0; i <= i1; i++) {
      if (drip(d, len * OVERSHOOT, i * s, jj * s) < reach) keep.add((i + 64) * 256 + jj + 128);
    }
  });
  for (const k of keep) tiles.push({ p: cells.get(k)!, w: s, h: s });
  return { tiles, drips };
}

/** A little different every time, so one team's paint isn't all one flat colour. Linear RGB in and out. */
export function vary(c: readonly number[], seed: number): [number, number, number] {
  const light = 0.88 + 0.26 * roll(seed, 90), hue = (roll(seed, 91) - 0.5) * 0.16, grey = (c[0] + c[1] + c[2]) / 3;
  // Turn a little about the grey axis, push away from grey a little, then lighten or darken.
  const cs = Math.cos(hue), sn = Math.sin(hue), k = (1 - cs) / 3, q = Math.sqrt(1 / 3) * sn;
  const m = [cs + k, k - q, k + q, k + q, cs + k, k - q, k - q, k + q, cs + k];
  const out = [0, 1, 2].map(i => {
    const t = m[i * 3] * c[0] + m[i * 3 + 1] * c[1] + m[i * 3 + 2] * c[2];
    return Math.max(0, Math.min(1, (grey + (t - grey) * 1.12) * light));
  });
  return [out[0], out[1], out[2]];
}

/** The same shape as `form`, for the paint's fragment shader. `shapeAt` takes the seed, seconds since it landed and the two drip lengths. */
export const SHAPE = /* glsl */ `
float roll(uint seed, uint i) {
  uint h = seed * 0x9e3779b1u + i * 0x85ebca77u;
  h ^= h >> 15u; h *= 0x2c1b3c6du;
  h ^= h >> 12u; h *= 0x297a2d39u;
  h ^= h >> 15u;
  return float(h) / 4294967296.0;
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float box(vec2 p) { p = abs(p); return max(p.x, p.y); }
float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return box(pa - ba * h) - r;
}
// A spring: 0 at first, up past 1, then settling on 1. Short-circuit once settled to skip exp/cos on 99% of splashes.
float pop(float t, float a, float b) { return t <= 0.0 ? 0.0 : t > 2.0 ? 1.0 : 1.0 - exp(-a * t) * cos(b * t); }
const float TAU = 6.2831853;
const float BLEND = 0.04;
// Distance to the edge, negative inside, and how far into the shine.
vec2 shapeAt(vec2 p, uint seed, float age, vec2 drips) {
  float R = 0.16 + 0.07 * roll(seed, 0u);
  float sc = pop(age, 23.0, 45.0);
  float reach = R * 3.15 * max(1.0, sc);
  if (abs(p.x) > reach || p.y > reach || p.y < -(reach + max(drips.x, drips.y) * 1.25)) return vec2(1.0, 1.0);
  float ang = TAU * roll(seed, 1u);
  int n = 3 + int(floor(roll(seed, 2u) * 3.0));
  float fn = float(n);
  float d = 1e3;
  if (sc > 0.0) {
    vec2 q = p / sc;
    vec2 off = vec2(cos(ang + 3.14159265 / fn), sin(ang + 3.14159265 / fn)) * R * 0.3;
    float b = smin(box(q) - R, box(q - off) - R * 0.82, BLEND);
    for (int k = 0; k < 5; k++) {
      if (k >= n) break;
      uint u = uint(k);
      float a = ang + TAU * (float(k) + 0.3 * (roll(seed, 3u + u) - 0.5)) / fn;
      float len = R * (1.2 + 0.6 * roll(seed, 8u + u)), tip = R * (0.24 + 0.12 * roll(seed, 13u + u));
      vec2 e = vec2(cos(a), sin(a)) * len;
      b = smin(b, min(capsule(q, vec2(0.0), e, tip * 0.62), box(q - e) - tip), BLEND);
    }
    d = b * sc;
  }
  int m = 3 + int(floor(roll(seed, 20u) * 3.0));
  for (int j = 0; j < 5; j++) {
    if (j >= m) break;
    uint u = uint(j);
    float s = pop(age - 0.008 - 0.01 * float(j), 26.0, 50.0);
    if (s <= 0.0) continue;
    float a = ang + TAU * (float(j % n) + 0.5 + 0.35 * (roll(seed, 21u + u) - 0.5)) / fn;
    float dist = R * (1.75 + 0.6 * roll(seed, 26u + u) + (j >= n ? 0.55 : 0.0));
    d = min(d, box(p - vec2(cos(a), sin(a)) * dist) - R * (0.14 + 0.12 * roll(seed, 31u + u)) * s);
  }
  float g = min(pop(age - 0.1, 8.0, 16.0), 1.22);
  for (int k = 0; k < 2; k++) {
    float len = drips[k] * g;
    if (len <= 0.0) continue;
    uint u = uint(k);
    float stem = R * (0.17 + 0.08 * roll(seed, 42u + u)), x = (k == 0 ? -1.0 : 1.0) * R * (0.1 + 0.45 * roll(seed, 40u + u)), top = -R * 0.5;
    vec2 end = vec2(x, top - len);
    d = smin(d, smin(capsule(p, vec2(x, top), end, stem), box(p - end) - stem * 1.5, BLEND), BLEND);
  }
  // A jelly-bean shine along the upper left of the body, and a dot beside it.
  float shine = 1e3;
  if (sc > 0.0) {
    vec2 q = p / sc - vec2(-0.4, 0.36) * R;
    float c = 0.7071, s = 0.7071;
    q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
    shine = (length(q / vec2(0.34, 0.16)) - R) * 0.16;
    shine = min(shine, length(p / sc - vec2(-0.02, 0.66) * R) - R * 0.1) * sc;
  }
  return vec2(d, shine);
}
// A single square fleck of the given half-width, never less than the two by two pixels about its middle.
vec2 fleckAt(vec2 p, float r, float age) {
  float sc = pop(age, 26.0, 50.0);
  r = max(r, 0.047);
  if (sc <= 0.0) return vec2(1e3);
  return vec2(box(p) - r * sc, length(p - vec2(-0.32, 0.32) * r * sc) - r * 0.22 * sc);
}`;
