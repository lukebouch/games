// Turns a map into one mesh, with how much sky and lamplight reaches each corner worked out once.
import { BEDROCK, CAP, TURF, cast, groundAt, type Mechanism, type Box, type Hit, type World } from './world.ts';
import { POLE } from './models.ts';
import { C } from './look.ts';
import { cut, type Rect } from './kit.ts';
import { rgb, srgb } from '../../kit/three/color.ts';
import { countryOf, groundColour, vistaOf, type Vista } from './land.ts';

/** World-space pivot and local axis of a moving decoration. */
export type Motion = Mechanism | ({ x: number; y: number; z: number; yaw: number } & ({ kind: 'sails' | 'boat' | 'balloon' } | { kind: 'car'; lane: number } | { kind: 'freight'; l: number }));
/** Ready for the graphics card. Light is red, green, blue from lamps (halved) and then daylight, 0 to 255. `bounce`, on the map itself, is red, green, blue of sunlight off what is near (halved). */
export type Baked = { pos: Float32Array; nor: Int8Array; col: Uint16Array; light: Uint8Array; bounce?: Uint8Array; idx: Uint32Array };
export type Moving = Baked & { motion: Motion };
/** Flat ground tops merged across equal-height plateaus, coloured per metre from `data` (sRGB RGBA, `w` by `d`) and lit smoothly from `(w+1)` by `(d+1)` bilinear textures. */
export type GroundTex = { w: number; d: number; data: Uint8Array; lightData: Uint8Array; bounceData: Uint8Array; mesh: Baked };
/** A map and the country round it. `detailNear` and `detailMid` hold small decorative boxes for distance culling during play. */
export type Scene = Baked & { wheels: Moving[]; vista: Vista; ground?: GroundTex; detailNear?: Baked; detailMid?: Baked };
export { rgb };

const r2 = Math.SQRT1_2;
/** Two rings of four rays, turned half a step so none run parallel to a wall. Spread as a face takes in light, so each counts the same. */
const NEAR: number[][] = [];
for (let i = 0; i < 8; i++) {
  const a = (i + 0.5) * Math.PI / 4, radius = i % 2 ? 0.88 : 0.5;
  NEAR.push([Math.cos(a) * radius, Math.sin(a) * radius, Math.sqrt(1 - radius * radius)]);
}
const SKY: number[][] = [[0, 1, 0]];
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; SKY.push([Math.cos(a) * r2, r2, Math.sin(a) * r2]); }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; SKY.push([Math.cos(a) * 0.98, 0.199, Math.sin(a) * 0.98]); }
const NX = [1, -1, 0, 0, 0, 0], NY = [0, 0, 1, -1, 0, 0], NZ = [0, 0, 0, 0, 1, -1];
const LAP = 0.0015, REACH = 1.5, FAR = 9, LAMP_FAR = 12, LAMP = [1, 0.72, 0.32];
/** How far the near rays look for something to throw sunlight back. */
const BOUNCE_FAR = 6;

/** Daylight 0 to 1 at a point facing `f` (or any way, with -1). */
function daylight(w: World, x: number, y: number, z: number, f: number) {
  let sum = 0, of = 0;
  for (const [dx, dy, dz] of SKY) {
    const up = f === 3 ? -0.25 : dy, dot = f < 0 ? 1 : NX[f] * dx + NY[f] * up + NZ[f] * dz;
    if (dot < 0.12 || f === 3 && dy > 0.5) continue;
    const l = f === 3 ? Math.hypot(dx, up, dz) : 1, h = cast(w, x, y, z, dx / l, up / l, dz / l, FAR);
    of++; sum += h ? h.dist / FAR * (h.box < 0 && f === 3 ? 1 : 0.55) : 1;
  }
  const s = of ? sum / of : 0;
  // Under cover it is never pitch dark.
  return 0.26 + 0.74 * Math.pow(s, 0.65);
}
const grids = new WeakMap<World, World['lamps'][]>();
/** The lamps that might reach a place, by squares as wide as a lamp reaches. */
function lampsNear(w: World, x: number, z: number) {
  const nx = Math.ceil(w.w / LAMP_FAR), nz = Math.ceil(w.d / LAMP_FAR), at = (v: number, half: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v + half) / LAMP_FAR)));
  let g = grids.get(w);
  if (!g) {
    grids.set(w, g = Array.from({ length: nx * nz }, () => []));
    for (const l of w.lamps) { const i = at(l.x, w.w / 2, nx), k = at(l.z, w.d / 2, nz); for (let b = Math.max(0, k - 1); b <= Math.min(nz - 1, k + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) g[b * nx + a].push(l); }
  }
  return g[at(z, w.d / 2, nz) * nx + at(x, w.w / 2, nx)];
}
const lit: [number, number, number] = [0, 0, 0];
function lamplight(w: World, x: number, y: number, z: number, f: number) {
  lit[0] = lit[1] = lit[2] = 0;
  for (const l of lampsNear(w, x, z)) {
    const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > LAMP_FAR * LAMP_FAR) continue;
    const d = Math.sqrt(d2) || 1e-3, cos = f < 0 ? 0.6 : (NX[f] * dx + NY[f] * dy + NZ[f] * dz) / d;
    if (cos <= -0.1) continue;
    const h = cast(w, x, y, z, dx / d, dy / d, dz / d, d - 0.05);
    if (h) continue;
    const e = Math.min(0.95, l.i / Math.PI * 0.95 / Math.pow(Math.max(0.6, d), 1.5) * (1 - (d / LAMP_FAR) ** 2) ** 2 * (Math.max(0, cos) * 0.75 + 0.25));
    for (let i = 0; i < 3; i++) lit[i] += e * LAMP[i];
  }
  return lit;
}
/** The light in the open air: daylight last. */
export function lightAt(w: World, x: number, y: number, z: number, out: Float32Array | number[]) {
  const l = lamplight(w, x, y, z, -1);
  for (let i = 0; i < 3; i++) out[i] = Math.min(0.9, l[i]);
  out[3] = daylight(w, x, y, z, -1);
}
export const sunny = (w: World, x: number, y: number, z: number) => !cast(w, x, y, z, w.sun[0], w.sun[1], w.sun[2], 60);

/** Light leaving a surface that a ray met, as the field's sun and sky light it: its colour, by sun where the sun reaches it and the open sky on its side. */
function glowOf(w: World, h: Hit, sunAt: Map<number, boolean>): readonly [number, number, number] {
  let c: readonly number[];
  if (h.box >= 0) c = rgb(w.boxes[h.box].c);
  else {
    const i = Math.floor(h.x - h.nx * 0.01 + w.w / 2), k = Math.floor(h.z - h.nz * 0.01 + w.d / 2), at = k * w.w + i;
    c = i < 0 || k < 0 || i >= w.w || k >= w.d ? rgb(w.palette.ground) : h.ny > 0 ? groundColour(w.terrain.cap[at], w.backdrop.ground) : rgb(w.terrain.turf?.[at] && h.y > w.terrain.h[at] - TURF ? w.terrain.turf[at] : w.terrain.soil[at]);
  }
  const facing = h.nx * w.sun[0] + h.ny * w.sun[1] + h.nz * w.sun[2];
  let sun = 0;
  if (facing > 0) {
    const x = h.x + h.nx * 0.02, y = h.y + h.ny * 0.02, z = h.z + h.nz * 0.02, key = ((Math.round(x * 4) + 4096) * 8192 + Math.round(y * 4) + 2048) * 8192 + Math.round(z * 4) + 4096;
    let s = sunAt.get(key);
    if (s === undefined) sunAt.set(key, s = sunny(w, x, y, z));
    if (s) sun = facing;
  }
  // As scene.ts lights it: the sun at 3.7 and the sky at 1.95, each over pi. Tops see the whole sky, undersides almost none of it.
  const e = 1.18 * sun + 0.62 * (h.ny > 0 ? 0.9 : h.ny < 0 ? 0.3 : 0.6);
  return [c[0] * e, c[1] * e, c[2] * e];
}

/** Whether a point is in something solid and drawn. */
export function inside(w: World, x: number, y: number, z: number, not = -1): boolean {
  if (y < groundAt(w, x, z)) return true;
  const i = Math.floor(x + w.w / 2), k = Math.floor(z + w.d / 2);
  if (i < 0 || k < 0 || i >= w.w || k >= w.d) return false;
  const { start, ids, b, see } = w.grid, c = k * w.w + i;
  for (let j = start[c]; j < start[c + 1]; j++) {
    const id = ids[j], o = id * 6;
    if (id !== not && !see[id] && x > b[o] && x < b[o + 3] && y > b[o + 1] && y < b[o + 4] && z > b[o + 2] && z < b[o + 5]) return true;
  }
  return false;
}

/** Decoration near a place: trims and floors that stand a little proud of what balls hit. */
export function decoNear(w: World) {
  const cells = new Map<number, Box[]>(), key = (i: number, k: number) => i * 4096 + k;
  for (const b of w.boxes) if (b.deco && !b.axle && !b.hide && !b.glow && !b.rx && !b.ry && !b.rz)
    for (let i = Math.floor(b.x0 / 2); i <= Math.floor(b.x1 / 2); i++) for (let k = Math.floor(b.z0 / 2); k <= Math.floor(b.z1 / 2); k++) { const q = cells.get(key(i, k)); if (q) q.push(b); else cells.set(key(i, k), [b]); }
  const none: Box[] = [];
  return (x: number, z: number) => cells.get(key(Math.floor(x / 2), Math.floor(z / 2))) ?? none;
}

/** Coincident faces flicker even after buried faces have been culled. Keep the
 * finish over the solid, then the later of two pieces. Only cut the shared area. */
function sharedFaces(w: World) {
  const holes = new Map<number, Rect[]>(), eps = 1e-6;
  const omit = (i: number, f: number, r: Rect) => {
    const key = i * 6 + f, list = holes.get(key);
    if (list) list.push(r); else holes.set(key, [r]);
  };
  const { boxes } = w;
  const order = boxes.flatMap((b, i) => b.hide || b.axle || b.rx || b.ry || b.rz ? [] : [i]).sort((i, j) => boxes[i].x0 - boxes[j].x0);
  for (const [n, i] of order.entries()) {
    const a = boxes[i];
    // Only compare boxes that overlap along x.
    for (let m = n + 1; m < order.length; m++) {
      const j = order[m], b = boxes[j];
      if (b.x0 >= a.x1 - eps) break;
      const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
      if (z1 - z0 <= eps) continue;
      const y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1);
      if (y1 - y0 <= eps) continue;
      const x0 = b.x0, x1 = Math.min(a.x1, b.x1);
      const id = !!a.deco === !!b.deco ? Math.min(i, j) : a.deco ? j : i;
      if (Math.abs(a.x1 - b.x1) < eps) omit(id, 0, [y0, z0, y1, z1]);
      if (Math.abs(a.x0 - b.x0) < eps) omit(id, 1, [y0, z0, y1, z1]);
      if (Math.abs(a.y1 - b.y1) < eps) omit(id, 2, [x0, z0, x1, z1]);
      if (Math.abs(a.y0 - b.y0) < eps) omit(id, 3, [x0, z0, x1, z1]);
      if (Math.abs(a.z1 - b.z1) < eps) omit(id, 4, [x0, y0, x1, y1]);
      if (Math.abs(a.z0 - b.z0) < eps) omit(id, 5, [x0, y0, x1, y1]);
    }
    // Rock ledges can also be flush with a step in the hillside.
    for (let x = Math.floor(a.x0); x < a.x1; x++) for (let z = Math.floor(a.z0); z < a.z1; z++) {
      const y = groundAt(w, x, z);
      if (Math.abs(a.y1 - y) < eps) omit(i, 2, [x, z, x + 1, z + 1]);
      if (y <= a.y0) continue;
      if (Math.abs(a.x1 - x - 1) < eps) omit(i, 0, [a.y0, z, y, z + 1]);
      if (Math.abs(a.x0 - x) < eps) omit(i, 1, [a.y0, z, y, z + 1]);
      if (Math.abs(a.z1 - z - 1) < eps) omit(i, 4, [x, a.y0, x + 1, y]);
      if (Math.abs(a.z0 - z) < eps) omit(i, 5, [x, a.y0, x + 1, y]);
    }
  }
  return holes;
}

/** Maximum per-channel difference (out of 255) allowed when merging coplanar quads with linear lighting/bounce. */
const MERGE_TOL_L = 8, MERGE_TOL_O = 13;
/** Whether `actual` matches the triangle-linear interpolation of the four corners at `(u, v)` in every channel up to `ch`. */
function fitsPacked(c00: number, c10: number, c11: number, c01: number, diag02: boolean, u: number, v: number, actual: number, ch: number, tol: number) {
  for (let s = 0; s < ch * 8; s += 8) {
    const a00 = c00 >>> s & 255, a10 = c10 >>> s & 255, a11 = c11 >>> s & 255, a01 = c01 >>> s & 255, got = actual >>> s & 255;
    const est = diag02
      ? (u >= v ? a00 + u * (a10 - a00) + v * (a11 - a10) : a00 + v * (a01 - a00) + u * (a11 - a01))
      : (u + v <= 1 ? a00 + u * (a10 - a00) + v * (a01 - a00) : a11 + (1 - u) * (a01 - a11) + (1 - v) * (a10 - a11));
    if (Math.abs(est - got) > tol) return false;
  }
  return true;
}

class MeshOut {
  n = 0; cap: number;
  pos: Float32Array; nor: Int8Array; col: Uint16Array; light: Uint8Array; bounce: Uint8Array;
  idx: number[] = [];
  constructor(cap = 1 << 16) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 4); this.col = new Uint16Array(cap * 4);
    this.light = new Uint8Array(cap * 4); this.bounce = new Uint8Array(cap * 4);
  }
  private grow() {
    this.cap *= 2;
    const g = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array>(o: T, n: T) => { n.set(o as never); return n; };
    this.pos = g(this.pos, new Float32Array(this.cap * 3)); this.nor = g(this.nor, new Int8Array(this.cap * 4));
    this.col = g(this.col, new Uint16Array(this.cap * 4)); this.light = g(this.light, new Uint8Array(this.cap * 4));
    this.bounce = g(this.bounce, new Uint8Array(this.cap * 4));
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], l: number, o: number) {
    if (this.n === this.cap) this.grow();
    const n = this.n++;
    this.pos[n * 3] = x; this.pos[n * 3 + 1] = y; this.pos[n * 3 + 2] = z;
    this.nor[n * 4] = nx * 127; this.nor[n * 4 + 1] = ny * 127; this.nor[n * 4 + 2] = nz * 127;
    this.col[n * 4] = c[0] * 65535; this.col[n * 4 + 1] = c[1] * 65535; this.col[n * 4 + 2] = c[2] * 65535; this.col[n * 4 + 3] = 65535;
    this.light[n * 4] = l & 255; this.light[n * 4 + 1] = l >> 8 & 255; this.light[n * 4 + 2] = l >> 16 & 255; this.light[n * 4 + 3] = l >>> 24;
    this.bounce[n * 4] = o & 255; this.bounce[n * 4 + 1] = o >> 8 & 255; this.bounce[n * 4 + 2] = o >> 16 & 255;
    return n;
  }
  done(): Baked {
    const n = this.n;
    return { pos: this.pos.slice(0, n * 3), nor: this.nor.slice(0, n * 4), col: this.col.slice(0, n * 4), light: this.light.slice(0, n * 4), bounce: this.bounce.slice(0, n * 4), idx: new Uint32Array(this.idx) };
  }
}

const WHITE: readonly [number, number, number] = [1, 1, 1];

/** Yields how far along it is, 0 to 1, as often as it can. With `texturedGround`, flat ground tops are merged into `ground` and coloured from a 1 m texture. */
export function* bake(w: World, texturedGround = false): Generator<number, Scene> {
  let out = new MeshOut(1 << 16);
  const gOut = texturedGround ? new MeshOut(1 << 14) : null;
  const nearOut = texturedGround ? new MeshOut(1 << 14) : null;
  const midOut = texturedGround ? new MeshOut(1 << 14) : null;
  const tolL = texturedGround ? 14 : MERGE_TOL_L, tolO = texturedGround ? 20 : MERGE_TOL_O;
  const defaultSeg = texturedGround ? 2.4 : 1.5;
  // What shade() worked out at a place: its light, then its bounce, packed.
  const cache = new Map<number, number>(), shaded: number[] = [], sunAt = new Map<number, boolean>();
  const pack = (r: number, g: number, b: number, a: number) => { const q = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))); return (q(r / 2) | q(g / 2) << 8 | q(b / 2) << 16 | q(a) << 24) >>> 0; };
  const DAY = pack(0, 0, 0, 1), GLOW = pack(1.6, 1.6, 1.6, 0);
  /** The light on face `f` at a point, sampled towards the middle of its own piece if the corner is buried. Returns where it is in `shaded`. */
  const shade = (x: number, y: number, z: number, f: number, mx: number, my: number, mz: number): number => {
    const ox = NX[f] * 0.03, oy = NY[f] * 0.03, oz = NZ[f] * 0.03, l = Math.hypot(mx - x, my - y, mz - z);
    let px = x + ox, py = y + oy, pz = z + oz;
    if (l > 1e-6) {
      const a = Math.min(0.02 / l, 1); px += (mx - x) * a; py += (my - y) * a; pz += (mz - z) * a;
      for (let i = 1; i <= 4 && inside(w, px, py, pz); i++) { const u = Math.min(0.9, i * 0.13 / l); px = x + ox + (mx - x) * u; py = y + oy + (my - y) * u; pz = z + oz + (mz - z) * u; }
    }
    const key = ((((Math.round(px * 20) + 4096) * 4096 + Math.round(py * 20) + 1024) * 8192) + Math.round(pz * 20) + 4096) * 6 + f, was = cache.get(key);
    if (was !== undefined) return was;
    let ao = 0, of = 0, br = 0, bg = 0, bb = 0;
    for (const [a, b, o] of NEAR) {
      const dx = f < 2 ? NX[f] * o : a, dy = f < 2 ? a : f < 4 ? NY[f] * o : b, dz = f < 4 ? b : NZ[f] * o, h = cast(w, px, py, pz, dx, dy, dz, BOUNCE_FAR);
      of += o;
      if (!h) continue;
      if (h.dist < REACH) ao += o * (1 - h.dist / REACH) ** 0.7;
      // Fade out towards the end of the ray, so there is no edge where something comes into reach.
      const g = glowOf(w, h, sunAt), fade = 1 - (h.dist / BOUNCE_FAR) ** 2;
      br += g[0] * fade; bg += g[1] * fade; bb += g[2] * fade;
    }
    // Deepen contact shadows without losing the last of the light in tight corners.
    const k = Math.max(0.32, 1 - 1.08 * ao / of), v = lamplight(w, px, py, pz, f), d = daylight(w, px, py, pz, f), m = NEAR.length;
    const at = shaded.length;
    shaded.push(pack(v[0] * k, v[1] * k, v[2] * k, d * k), pack(br / m, bg / m, bb / m, 0));
    cache.set(key, at);
    return at;
  };
  const P = new Float64Array(12), L = [0, 0, 0, 0], O = [0, 0, 0, 0];
  const bright = (l: number) => (l >>> 24) + ((l & 255) + (l >> 8 & 255)) * 0.5;
  // Trims too, which inside() knows nothing of.
  const trims = decoNear(w), filled = (x: number, y: number, z: number, not: number) => {
    if (inside(w, x, y, z, not)) return true;
    for (const b of trims(x, z)) if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1) return true;
    return false;
  };
  /** What of a piece is buried in other boxes, as rectangles on its face. */
  const walls = (ax: number, at: number, a: number, p: number, b: number, q: number, not: number): Rect[] => {
    const out: Rect[] = [], x0 = ax === 0 ? at : a, x1 = ax === 0 ? at : b, z0 = ax === 0 ? p : at, z1 = ax === 0 ? q : at, { start, ids, see } = w.grid;
    const i0 = Math.max(0, Math.floor(x0 + hw)), i1 = Math.min(w.w - 1, Math.floor(x1 + hw - 1e-6)), k0 = Math.max(0, Math.floor(z0 + hd)), k1 = Math.min(w.d - 1, Math.floor(z1 + hd - 1e-6)), seen = new Set<number>();
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) for (let j = start[k * w.w + i]; j < start[k * w.w + i + 1]; j++) {
      const id = ids[j], o = w.boxes[id];
      if (id === not || see[id] || o.hide || seen.has(id)) continue;
      seen.add(id);
      const r: Rect | null = ax === 0 ? (at > o.x0 && at < o.x1 ? [o.y0, o.z0, o.y1, o.z1] : null) : at > o.z0 && at < o.z1 ? [o.x0, o.y0, o.x1, o.y1] : null;
      if (!r) continue;
      const c: Rect = [Math.max(a, r[0]), Math.max(p, r[1]), Math.min(b, r[2]), Math.min(q, r[3])];
      if (c[2] - c[0] > 0.01 && c[3] - c[1] > 0.01) out.push(c);
    }
    return out;
  };
  const M3 = [0, 0, 0], Q = [0, 0, 0];
  /** Draws a piece a hair over any edge where its surface goes on, so nothing dark shows through where pieces of different sizes meet. `mask` bits (u-, u+, v-, v+) can skip interior grid splits that are already watertight. */
  const lap = (f: number, mx: number, my: number, mz: number, mask = 15) => {
    const ax = f >> 1, out = f % 2 ? -0.004 : 0.004;
    M3[0] = mx; M3[1] = my; M3[2] = mz;
    let bit = 1;
    for (let k = 0; k < 3; k++) if (k !== ax) for (const sign of [-1, 1]) {
      const check = mask & bit;
      bit <<= 1;
      if (!check) continue;
      const edge = Math.max((P[k] - M3[k]) * sign, (P[6 + k] - M3[k]) * sign), at = M3[k] + edge * sign, o = 3 - ax - k;
      let goes = false;
      for (const u of [0, -0.9, 0.9]) {
        Q[k] = at + sign * 0.004; Q[o] = M3[o] + (P[o] - M3[o]) * u; Q[ax] = M3[ax] - out;
        if (!filled(Q[0], Q[1], Q[2], -1)) continue;
        Q[ax] = M3[ax] + out;
        if (!filled(Q[0], Q[1], Q[2], -1)) { goes = true; break; }
      }
      if (goes) for (let i = 0; i < 4; i++) if ((P[i * 3 + k] - M3[k]) * sign > 0) P[i * 3 + k] = at + sign * LAP;
    }
  };
  /** Emits a quad into `dst` using the current `P`, `L`, `O`. */
  const emitQuad = (dst: MeshOut, f: number, c: readonly number[], doLap: boolean, lapMask = 15) => {
    const mx = (P[0] + P[6]) / 2, my = (P[1] + P[7]) / 2, mz = (P[2] + P[8]) / 2;
    const a = dst.n;
    if (doLap && lapMask) lap(f, mx, my, mz, lapMask);
    for (let i = 0; i < 4; i++) dst.vert(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], NX[f], NY[f], NZ[f], c, L[i], O[i]);
    // Split along the diagonal that keeps the shading even.
    if (Math.abs(bright(L[0]) - bright(L[2])) <= Math.abs(bright(L[1]) - bright(L[3]))) dst.idx.push(a, a + 1, a + 2, a, a + 2, a + 3); else dst.idx.push(a + 1, a + 2, a + 3, a + 1, a + 3, a);
  };
  /** One flat piece. Corners go round counterclockwise as seen from outside. */
  const quad = (f: number, c: readonly number[], flat: number | null) => {
    const mx = (P[0] + P[6]) / 2, my = (P[1] + P[7]) / 2, mz = (P[2] + P[8]) / 2;
    for (let i = 0; i < 4; i++) {
      if (flat !== null) { L[i] = flat; O[i] = 0; continue; }
      const s = shade(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], f, mx, my, mz);
      L[i] = shaded[s]; O[i] = shaded[s + 1];
    }
    emitQuad(out, f, c, flat !== DAY);
  };
  // Scratch buffers for grid-based shading and greedy quad merging in face().
  let gCell = new Uint8Array(64), gL = new Uint32Array(81), gO = new Uint32Array(81), gDone = new Uint8Array(81);
  /** A face at `at` along its normal, from (u0, v0) to (u1, v1) on the other two axes, cut into pieces and greedily merged where lighting is linear. */
  const face = (f: number, at: number, u0: number, v0: number, u1: number, v1: number, c: readonly number[], flat: number | null, not: number, hide: boolean, seg = defaultSeg) => {
    const unsub = flat !== null && !hide;
    const nu = unsub ? 1 : Math.max(1, Math.ceil((u1 - u0) / seg - 0.01)), nv = unsub ? 1 : Math.max(1, Math.ceil((v1 - v0) / seg - 0.01));
    const ax = f >> 1, pos = f % 2 === 0, flip = pos !== (ax === 1);
    const put = (i: number, u: number, v: number) => { if (ax === 0) { P[i * 3] = at; P[i * 3 + 1] = u; P[i * 3 + 2] = v; } else if (ax === 1) { P[i * 3] = u; P[i * 3 + 1] = at; P[i * 3 + 2] = v; } else { P[i * 3] = u; P[i * 3 + 1] = v; P[i * 3 + 2] = at; } };
    const e = pos ? 0.012 : -0.012, covered = (u: number, v: number) => (ax === 0 ? filled(at + e, u, v, not) : ax === 1 ? filled(u, at + e, v, not) : filled(u, v, at + e, not));
    // The middle and the corners can be buried with a strip along an edge still showing, as where a crate's corner post stands proud of its side, so test the middle of each edge too.
    const buried = (a: number, p: number, b: number, q: number) => {
      const g = Math.min(0.02, (b - a) / 4), h = Math.min(0.02, (q - p) / 4), mu = (a + b) / 2, mv = (p + q) / 2;
      return covered(mu, mv) && covered(a + g, p + h) && covered(b - g, p + h) && covered(a + g, q - h) && covered(b - g, q - h) && covered(mu, p + h) && covered(mu, q - h) && covered(a + g, mv) && covered(b - g, mv);
    };
    const piece = (a: number, p: number, b: number, q: number) => { if (flip) { put(0, a, p); put(1, b, p); put(2, b, q); put(3, a, q); } else { put(0, a, p); put(1, a, q); put(2, b, q); put(3, b, p); } quad(f, c, flat); };
    if (nu === 1 && nv === 1) {
      if (hide && buried(u0, v0, u1, v1)) return;
      const over = hide && ax !== 1 && not >= 0 ? walls(ax, at + e, u0, v0, u1, v1, not) : [];
      if (over.length) for (const [k, l, m, o] of cut([u0, v0, u1, v1], over)) piece(k, l, m, o); else piece(u0, v0, u1, v1);
      return;
    }
    const cells = nu * nv, cols = nu + 1, verts = cols * (nv + 1);
    if (gCell.length < cells) gCell = new Uint8Array(cells);
    if (gL.length < verts) { gL = new Uint32Array(verts); gO = new Uint32Array(verts); gDone = new Uint8Array(verts); }
    gCell.fill(0, 0, cells); gDone.fill(0, 0, verts);
    const du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
    let any = false;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = u0 + du * i, b = u0 + du * (i + 1), p = v0 + dv * j, q = v0 + dv * (j + 1);
      if (hide && buried(a, p, b, q)) continue;
      const over = hide && ax !== 1 && not >= 0 ? walls(ax, at + e, a, p, b, q, not) : [];
      if (over.length) { for (const [k, l, m, o] of cut([a, p, b, q], over)) piece(k, l, m, o); continue; }
      gCell[j * nu + i] = 1; any = true;
    }
    if (!any) return;
    // Sample lighting once per grid vertex that belongs to a visible uncut cell.
    const fmu = (u0 + u1) / 2, fmv = (v0 + v1) / 2;
    const fmx = ax === 0 ? at : fmu, fmy = ax === 0 ? fmu : ax === 1 ? at : fmv, fmz = ax === 2 ? at : fmv;
    const sampleVert = (i: number, j: number) => {
      const vi = j * cols + i;
      if (gDone[vi]) return;
      gDone[vi] = 1;
      if (flat !== null) { gL[vi] = flat; gO[vi] = 0; return; }
      const u = u0 + du * i, v = v0 + dv * j;
      const x = ax === 0 ? at : u, y = ax === 0 ? u : ax === 1 ? at : v, z = ax === 2 ? at : v;
      const s = shade(x, y, z, f, fmx, fmy, fmz);
      gL[vi] = shaded[s]; gO[vi] = shaded[s + 1];
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (gCell[j * nu + i]) {
      sampleVert(i, j); sampleVert(i + 1, j); sampleVert(i, j + 1); sampleVert(i + 1, j + 1);
    }
    const canRect = (i0: number, j0: number, i1: number, j1: number) => {
      if (flat !== null) return true;
      const v00 = j0 * cols + i0, v10 = j0 * cols + i1, v11 = j1 * cols + i1, v01 = j1 * cols + i0;
      const l00 = gL[v00], l10 = gL[v10], l11 = gL[v11], l01 = gL[v01];
      const o00 = gO[v00], o10 = gO[v10], o11 = gO[v11], o01 = gO[v01];
      const diag02 = Math.abs(bright(l00) - bright(l11)) <= Math.abs(bright(l10) - bright(l01));
      const wu = i1 - i0, wv = j1 - j0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if ((i === i0 || i === i1) && (j === j0 || j === j1)) continue;
        const vi = j * cols + i, u = (i - i0) / wu, v = (j - j0) / wv;
        if (!fitsPacked(l00, l10, l11, l01, diag02, u, v, gL[vi], 4, tolL)) return false;
        if (!fitsPacked(o00, o10, o11, o01, diag02, u, v, gO[vi], 3, tolO)) return false;
      }
      return true;
    };
    for (let j0 = 0; j0 < nv; j0++) for (let i0 = 0; i0 < nu; i0++) {
      if (!gCell[j0 * nu + i0]) continue;
      let i1 = i0 + 1;
      while (i1 < nu && gCell[j0 * nu + i1] && canRect(i0, j0, i1 + 1, j0 + 1)) i1++;
      let j1 = j0 + 1;
      outer: while (j1 < nv) {
        for (let i = i0; i < i1; i++) if (!gCell[j1 * nu + i]) break outer;
        if (!canRect(i0, j0, i1, j1 + 1)) break;
        j1++;
      }
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) gCell[j * nu + i] = 0;
      const a = u0 + du * i0, b = u0 + du * i1, p = v0 + dv * j0, q = v0 + dv * j1;
      const v00 = j0 * cols + i0, v10 = j0 * cols + i1, v11 = j1 * cols + i1, v01 = j1 * cols + i0;
      if (flip) {
        put(0, a, p); put(1, b, p); put(2, b, q); put(3, a, q);
        L[0] = gL[v00]; L[1] = gL[v10]; L[2] = gL[v11]; L[3] = gL[v01];
        O[0] = gO[v00]; O[1] = gO[v10]; O[2] = gO[v11]; O[3] = gO[v01];
      } else {
        put(0, a, p); put(1, a, q); put(2, b, q); put(3, b, p);
        L[0] = gL[v00]; L[1] = gL[v01]; L[2] = gL[v11]; L[3] = gL[v10];
        O[0] = gO[v00]; O[1] = gO[v01]; O[2] = gO[v11]; O[3] = gO[v10];
      }
      const lapMask = (i0 === 0 ? 1 : 0) | (i1 === nu ? 2 : 0) | (j0 === 0 ? 4 : 0) | (j1 === nv ? 8 : 0);
      emitQuad(out, f, c, flat !== DAY, lapMask);
    }
  };
  const shared = sharedFaces(w);
  const solid = (b: Box, i: number, flat: number | null, hide = true, skipBottom = false) => {
    // The ground over a tunnel is a box too.
    const c = groundColour(b.c, w.backdrop.ground);
    const id = b.deco ? -1 : i;
    const side = (f: number, at: number, u: number, v: number, endU: number, endV: number) => {
      const holes = shared.get(i * 6 + f);
      if (!holes) face(f, at, u, v, endU, endV, c, flat, id, hide);
      else for (const r of cut([u, v, endU, endV], holes)) face(f, at, ...r, c, flat, id, hide);
    };
    side(0, b.x1, b.y0, b.z0, b.y1, b.z1); side(1, b.x0, b.y0, b.z0, b.y1, b.z1);
    side(2, b.y1, b.x0, b.z0, b.x1, b.z1); if (!skipBottom) side(3, b.y0, b.x0, b.z0, b.x1, b.z1);
    side(4, b.z1, b.x0, b.y0, b.x1, b.y1); side(5, b.z0, b.x0, b.y0, b.x1, b.y1);
  };
  const rideLight = w.lamps.some(l => l.night) ? pack(0.66, 0.66, 0.66, 1) : DAY;
  const turned = (b: Box) => {
    const c = rgb(b.c), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, mz = (b.z0 + b.z1) / 2, from = out.n, flat = b.glow ? GLOW : b.axle && b.axle.kind !== 'wheel' && b.axle.lit ? rideLight : DAY;
    const flatOnGround = texturedGround && !b.axle && !b.rx && !b.rz && b.y0 <= groundAt(w, mx, mz) + 0.02;
    solid(b, -1, flat, false, flatOnGround);
    const cx = Math.cos(b.rx ?? 0), sx = Math.sin(b.rx ?? 0), cy = Math.cos(b.ry ?? 0), sy = Math.sin(b.ry ?? 0), cz = Math.cos(b.rz ?? 0), sz = Math.sin(b.rz ?? 0);
    const spin = (a: Float32Array | Int8Array, o: number, dx: number, dy: number, dz: number) => {
      let x = a[o] - dx, y = a[o + 1] - dy, z = a[o + 2] - dz, t = x * cz - y * sz;
      y = x * sz + y * cz; x = t; t = x * cy + z * sy; z = z * cy - x * sy; x = t; t = y * cx - z * sx; z = y * sx + z * cx; y = t;
      a[o] = x + dx; a[o + 1] = y + dy; a[o + 2] = z + dz;
    };
    for (let i = from; i < out.n; i++) { spin(out.pos, i * 3, mx, my, mz); spin(out.nor, i * 4, 0, 0, 0); }
    return c;
  };
  const country = countryOf(w), beyond = (x: number, z: number) => (country ? country.block(x, z, 1) : 0);
  const hw = w.w / 2, hd = w.d / 2, { h, cap: caps, soil, turf } = w.terrain;
  // Water is opaque, so ground tops and cliff sections completely beneath it are never seen.
  const waterY = new Float32Array(w.w * w.d).fill(-1e9);
  for (const q of w.water) {
    const i0 = Math.max(0, Math.ceil(q.x0 + hw)), i1 = Math.min(w.w, Math.floor(q.x1 + hw));
    const k0 = Math.max(0, Math.ceil(q.z0 + hd)), k1 = Math.min(w.d, Math.floor(q.z1 + hd));
    for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) { const c = k * w.w + i; if (q.y > waterY[c]) waterY[c] = q.y; }
  }
  // Except under a roof below the water with room to stand, like a dry tunnel under a basin: its floor, and the walls down to it, are seen from inside. Piles and hulls are too low to count.
  {
    const { start, ids, b, see } = w.grid;
    for (let c = 0; c < w.w * w.d; c++) {
      if (waterY[c] <= h[c]) continue;
      const x = c % w.w - hw, z = Math.floor(c / w.w) - hd;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const id = ids[j], o = id * 6;
        if (see[id] || w.boxes[id].hide || b[o + 1] <= h[c] + 1 || b[o + 1] >= waterY[c]) continue;
        if (b[o] < x + 1 - 0.01 && b[o + 3] > x + 0.01 && b[o + 2] < z + 1 - 0.01 && b[o + 5] > z + 0.01) { waterY[c] = -1e9; break; }
      }
    }
  }
  const BANDS = ['cap', 'turf', 'soil'] as const;
  const emitTerrainWalls = (topColors: (readonly number[])[]) => {
    // Merge adjacent 1 m cliff strips with matching vertical bounds and close colour before calling face().
    const colClose = (a: readonly number[], b: readonly number[], tol: number) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
    const run = (f: number, at: number, len: number, get: (idx: number) => { a: number; b: number; col: readonly number[]; key: string; isCap: boolean } | null) => {
      let i = 0;
      while (i < len) {
        const s = get(i);
        if (!s) { i++; continue; }
        let j = i + 1;
        while (j < len) {
          const t = get(j);
          if (!t || t.a !== s.a || t.b !== s.b || (s.isCap ? !colClose(t.col, s.col, 0.018) : t.key !== s.key)) break;
          j++;
        }
        const u0 = (f < 2 ? i - hd : i - hw), u1 = (f < 2 ? j - hd : j - hw), wSeg = texturedGround ? 2.8 : 1.4;
        if (f < 2) face(f, at, s.a, u0, s.b, u1, s.col, null, -1, true, wSeg);
        else face(f, at, u0, s.a, u1, s.b, s.col, null, -1, true, wSeg);
        i = j;
      }
    };
    // Each side in up to three bands, from the top: the cap in the ground's own colour, turf on a map that has it, and soil.
    const stripOf = (c: number, o: number, bx: number, bz: number, band: 'cap' | 'turf' | 'soil') => {
      const isCap = band === 'cap', green = turf?.[c];
      if (band === 'turf' && !green) return null;
      const y = h[c], rawLow = o < 0 ? beyond(bx, bz) : h[o];
      if (rawLow >= y) return null;
      const wy = o >= 0 ? waterY[o] : -1e9;
      const low = wy > -1e8 ? Math.max(rawLow, wy - 0.05) : rawLow;
      if (low >= y - 1e-4) return null;
      const a = isCap ? Math.max(low, y - CAP) : band === 'turf' ? Math.max(low, y - TURF) : Math.max(low, BEDROCK);
      const b = isCap ? y : Math.max(low, y - (band === 'soil' && green ? TURF : CAP));
      if (b - a <= 1e-4) return null;
      const key = isCap ? '' : band === 'turf' ? green! : soil[c];
      return { a, b, col: isCap ? topColors[c] : rgb(key), key, isCap };
    };
    for (let i = 0; i < w.w; i++) {
      const x = i - hw;
      for (const band of BANDS) {
        run(0, x + 1, w.d, k => stripOf(k * w.w + i, i < w.w - 1 ? k * w.w + i + 1 : -1, x + 1.5, k - hd + 0.5, band));
        run(1, x, w.d, k => stripOf(k * w.w + i, i ? k * w.w + i - 1 : -1, x - 0.5, k - hd + 0.5, band));
      }
    }
    for (let k = 0; k < w.d; k++) {
      const z = k - hd;
      for (const band of BANDS) {
        run(4, z + 1, w.w, i => stripOf(k * w.w + i, k < w.d - 1 ? (k + 1) * w.w + i : -1, i - hw + 0.5, z + 1.5, band));
        run(5, z, w.w, i => stripOf(k * w.w + i, k ? (k - 1) * w.w + i : -1, i - hw + 0.5, z - 0.5, band));
      }
    }
    // The side of the land beyond, where a hole runs to the edge of the map.
    for (let k = 0; k < w.d; k++) {
      const z = k - hd;
      for (const i of [0, w.w - 1]) {
        const c = k * w.w + i, y = h[c], x = i - hw;
        let top = 0;
        if (!i && (top = beyond(x - 0.5, z + 0.5)) > y) face(0, x, y, z, top, z + 1, rgb(soil[c]), null, -1, false, 1.1);
        if (i === w.w - 1 && (top = beyond(x + 1.5, z + 0.5)) > y) face(1, x + 1, y, z, top, z + 1, rgb(soil[c]), null, -1, false, 1.1);
      }
    }
    for (let i = 0; i < w.w; i++) {
      const x = i - hw;
      for (const k of [0, w.d - 1]) {
        const c = k * w.w + i, y = h[c], z = k - hd;
        let top = 0;
        if (!k && (top = beyond(x + 0.5, z - 0.5)) > y) face(4, z, x, y, x + 1, top, rgb(soil[c]), null, -1, false, 1.1);
        if (k === w.d - 1 && (top = beyond(x + 0.5, z + 1.5)) > y) face(5, z + 1, x, y, x + 1, top, rgb(soil[c]), null, -1, false, 1.1);
      }
    }
  };
  const groundData = texturedGround ? new Uint8Array(w.w * w.d * 4) : null;
  const lightData = texturedGround ? new Uint8Array((w.w + 1) * (w.d + 1) * 4) : null;
  const bounceData = texturedGround ? new Uint8Array((w.w + 1) * (w.d + 1) * 4) : null;
  const topColors = new Array<readonly number[]>(w.w * w.d);
  // The ground, with the sides of whatever is dug.
  if (texturedGround && gOut && groundData && lightData && bounceData) {
    const vis = new Uint8Array(w.w * w.d);
    const coveredTop = (x: number, y: number, z: number) => filled(x + 0.5, y + 0.012, z + 0.5, -1) && filled(x + 0.02, y + 0.012, z + 0.02, -1) && filled(x + 0.98, y + 0.012, z + 0.02, -1) && filled(x + 0.02, y + 0.012, z + 0.98, -1) && filled(x + 0.98, y + 0.012, z + 0.98, -1);
    for (let k = 0; k < w.d; k++) {
      for (let i = 0; i < w.w; i++) {
        const c = k * w.w + i, y = h[c], x = i - hw, z = k - hd;
        const topColour = groundColour(caps[c], w.backdrop.ground);
        topColors[c] = topColour;
        groundData[c * 4] = srgb(topColour[0]); groundData[c * 4 + 1] = srgb(topColour[1]); groundData[c * 4 + 2] = srgb(topColour[2]); groundData[c * 4 + 3] = 255;
        if (y >= waterY[c] - 0.01 && !coveredTop(x, y, z)) vis[c] = 1;
      }
      if (k % 16 === 15) yield k / w.d * 0.05;
    }
    emitTerrainWalls(topColors);
    yield 0.15;
    // Sample each visible terrain cell's four corners (sharing interior plateau vertices).
    const tL = new Uint32Array(w.w * w.d * 4), tO = new Uint32Array(w.w * w.d * 4);
    const vCols = w.w + 1, openV = new Int32Array(vCols * (w.d + 1)).fill(-1);
    for (let k = 0; k < w.d; k++) {
      for (let i = 0; i < w.w; i++) {
        const c = k * w.w + i;
        if (!vis[c]) continue;
        const y = h[c], x = i - hw, z = k - hd, mx = x + 0.5, mz = z + 0.5, o4 = c * 4;
        for (let cj = 0; cj < 2; cj++) for (let ci = 0; ci < 2; ci++) {
          const gi = i + ci, gk = k + cj, px = gi - hw, pz = gk - hd;
          // Reuse one un-nudged sample whenever all four cells meeting at (gi, gk) are open ground at the same height.
          let s = -1;
          if (gi > 0 && gi < w.w && gk > 0 && gk < w.d) {
            const c00 = (gk - 1) * w.w + (gi - 1), c10 = c00 + 1, c01 = c00 + w.w, c11 = c01 + 1;
            if (vis[c00] && vis[c10] && vis[c01] && vis[c11] && h[c00] === y && h[c10] === y && h[c01] === y && h[c11] === y && !inside(w, px, y + 0.03, pz)) {
              const vi = gk * vCols + gi;
              s = openV[vi];
              if (s < 0) openV[vi] = s = shade(px, y, pz, 2, px, y, pz);
            }
          }
          if (s < 0) s = shade(px, y, pz, 2, mx, y, mz);
          const corner = cj * 2 + ci; // 0:(0,0), 1:(1,0), 2:(0,1), 3:(1,1)
          tL[o4 + corner] = shaded[s]; tO[o4 + corner] = shaded[s + 1];
        }
      }
      if (k % 8 === 7) yield 0.15 + k / w.d * 0.15;
    }
    // Build (w+1) x (d+1) vertex-grid lighting and bounce textures. Each grid vertex takes the majority height's values.
    const vPackL = new Uint32Array(vCols * (w.d + 1)), vPackO = new Uint32Array(vCols * (w.d + 1));
    const nbrL = [0, 0, 0, 0], nbrO = [0, 0, 0, 0], nbrY = [0, 0, 0, 0];
    for (let gk = 0; gk <= w.d; gk++) for (let gi = 0; gi <= w.w; gi++) {
      const vi = gk * vCols + gi, sOpen = openV[vi];
      let pl = 0, po = 0;
      if (sOpen >= 0) {
        pl = shaded[sOpen]; po = shaded[sOpen + 1];
      } else {
        let cnt = 0;
        for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) {
          const ci = gi - di, ck = gk - dj;
          if (ci < 0 || ck < 0 || ci >= w.w || ck >= w.d) continue;
          const cell = ck * w.w + ci;
          if (!vis[cell]) continue;
          const corner = dj * 2 + di;
          nbrL[cnt] = tL[cell * 4 + corner]; nbrO[cnt] = tO[cell * 4 + corner]; nbrY[cnt] = h[cell];
          cnt++;
        }
        if (cnt > 0) {
          // Pick the height shared by the most visible cells at this vertex (tie-break: highest).
          let bestIdx = 0, bestFreq = 0;
          for (let a = 0; a < cnt; a++) {
            let freq = 0;
            for (let b = 0; b < cnt; b++) if (nbrY[b] === nbrY[a]) freq++;
            if (freq > bestFreq || (freq === bestFreq && nbrY[a] > nbrY[bestIdx])) { bestFreq = freq; bestIdx = a; }
          }
          const targetY = nbrY[bestIdx];
          let lr = 0, lg = 0, lb = 0, la = 0, or = 0, og = 0, ob = 0, n = 0;
          for (let a = 0; a < cnt; a++) if (nbrY[a] === targetY) {
            const L0 = nbrL[a], O0 = nbrO[a];
            lr += L0 & 255; lg += L0 >> 8 & 255; lb += L0 >> 16 & 255; la += L0 >>> 24;
            or += O0 & 255; og += O0 >> 8 & 255; ob += O0 >> 16 & 255;
            n++;
          }
          pl = (Math.round(lr / n) | Math.round(lg / n) << 8 | Math.round(lb / n) << 16 | Math.round(la / n) << 24) >>> 0;
          po = (Math.round(or / n) | Math.round(og / n) << 8 | Math.round(ob / n) << 16) >>> 0;
        }
      }
      vPackL[vi] = pl; vPackO[vi] = po;
      const o4 = vi * 4;
      lightData[o4] = pl & 255; lightData[o4 + 1] = pl >> 8 & 255; lightData[o4 + 2] = pl >> 16 & 255; lightData[o4 + 3] = pl >>> 24;
      bounceData[o4] = po & 255; bounceData[o4 + 1] = po >> 8 & 255; bounceData[o4 + 2] = po >> 16 & 255; bounceData[o4 + 3] = 255;
    }
    const close4 = (a: number, b: number, ch: number, tol: number) => {
      for (let s = 0; s < ch * 8; s += 8) if (Math.abs((a >>> s & 255) - (b >>> s & 255)) > tol) return false;
      return true;
    };
    // Cells whose four corners match the smooth vertex grid merge purely by height into `gOut`; discontinuous step/wall borders stay exact per-vertex in `out`.
    const smooth = new Uint8Array(w.w * w.d);
    for (let k = 0; k < w.d; k++) for (let i = 0; i < w.w; i++) {
      const c = k * w.w + i;
      if (!vis[c]) continue;
      let ok = true;
      for (let cj = 0; cj < 2 && ok; cj++) for (let ci = 0; ci < 2 && ok; ci++) {
        const vi = (k + cj) * vCols + (i + ci), corner = cj * 2 + ci;
        if (!close4(tL[c * 4 + corner], vPackL[vi], 4, 10) || !close4(tO[c * 4 + corner], vPackO[vi], 3, 14)) ok = false;
      }
      if (ok) { smooth[c] = 1; vis[c] = 0; }
    }
    const MAX_SPAN = 32;
    for (let k0 = 0; k0 < w.d; k0++) for (let i0 = 0; i0 < w.w; i0++) {
      const c0 = k0 * w.w + i0;
      if (!smooth[c0]) continue;
      const y = h[c0];
      let i1 = i0 + 1;
      while (i1 < w.w && i1 - i0 < MAX_SPAN && smooth[k0 * w.w + i1] && h[k0 * w.w + i1] === y) i1++;
      let k1 = k0 + 1;
      outerS: while (k1 < w.d && k1 - k0 < MAX_SPAN) {
        for (let i = i0; i < i1; i++) if (!smooth[k1 * w.w + i] || h[k1 * w.w + i] !== y) break outerS;
        k1++;
      }
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) smooth[k * w.w + i] = 0;
      const x0 = i0 - hw, x1 = i1 - hw, z0 = k0 - hd, z1 = k1 - hd;
      P[0] = x0; P[1] = y; P[2] = z0; P[3] = x0; P[4] = y; P[5] = z1; P[6] = x1; P[7] = y; P[8] = z1; P[9] = x1; P[10] = y; P[11] = z0;
      L[0] = L[1] = L[2] = L[3] = DAY; O[0] = O[1] = O[2] = O[3] = 0;
      emitQuad(gOut, 2, WHITE, true);
    }
    // Greedy-merge remaining discontinuous border cells into `out` where height, colour, and linear lighting match.
    const colCloseTop = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] - b[0]) <= 0.015 && Math.abs(a[1] - b[1]) <= 0.015 && Math.abs(a[2] - b[2]) <= 0.015;
    const canBorder = (i0: number, k0: number, i1: number, k1: number) => {
      const c00 = k0 * w.w + i0, c10 = k0 * w.w + (i1 - 1), c01 = (k1 - 1) * w.w + i0, c11 = (k1 - 1) * w.w + (i1 - 1);
      const l00 = tL[c00 * 4], l10 = tL[c10 * 4 + 1], l01 = tL[c01 * 4 + 2], l11 = tL[c11 * 4 + 3];
      const o00 = tO[c00 * 4], o10 = tO[c10 * 4 + 1], o01 = tO[c01 * 4 + 2], o11 = tO[c11 * 4 + 3];
      const diag02 = Math.abs(bright(l00) - bright(l11)) <= Math.abs(bright(l10) - bright(l01));
      const wu = i1 - i0, wk = k1 - k0;
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
        const o4 = (k * w.w + i) * 4;
        for (let cj = 0; cj < 2; cj++) for (let ci = 0; ci < 2; ci++) {
          const u = (i - i0 + ci) / wu, v = (k - k0 + cj) / wk, corner = cj * 2 + ci;
          if (!fitsPacked(l00, l10, l11, l01, diag02, u, v, tL[o4 + corner], 4, tolL)) return false;
          if (!fitsPacked(o00, o10, o11, o01, diag02, u, v, tO[o4 + corner], 3, tolO)) return false;
        }
      }
      return true;
    };
    for (let k0 = 0; k0 < w.d; k0++) for (let i0 = 0; i0 < w.w; i0++) {
      const c0 = k0 * w.w + i0;
      if (!vis[c0]) continue;
      const y = h[c0], col0 = topColors[c0];
      let i1 = i0 + 1;
      while (i1 < w.w && i1 - i0 < 16 && vis[k0 * w.w + i1] && h[k0 * w.w + i1] === y && colCloseTop(topColors[k0 * w.w + i1], col0) && canBorder(i0, k0, i1 + 1, k0 + 1)) i1++;
      let k1 = k0 + 1;
      outerB: while (k1 < w.d && k1 - k0 < 16) {
        for (let i = i0; i < i1; i++) if (!vis[k1 * w.w + i] || h[k1 * w.w + i] !== y || !colCloseTop(topColors[k1 * w.w + i], col0)) break outerB;
        if (!canBorder(i0, k0, i1, k1 + 1)) break;
        k1++;
      }
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) vis[k * w.w + i] = 0;
      const x0 = i0 - hw, x1 = i1 - hw, z0 = k0 - hd, z1 = k1 - hd;
      const c00 = k0 * w.w + i0, c10 = k0 * w.w + (i1 - 1), c01 = (k1 - 1) * w.w + i0, c11 = (k1 - 1) * w.w + (i1 - 1);
      P[0] = x0; P[1] = y; P[2] = z0; P[3] = x0; P[4] = y; P[5] = z1; P[6] = x1; P[7] = y; P[8] = z1; P[9] = x1; P[10] = y; P[11] = z0;
      L[0] = tL[c00 * 4]; L[1] = tL[c01 * 4 + 2]; L[2] = tL[c11 * 4 + 3]; L[3] = tL[c10 * 4 + 1];
      O[0] = tO[c00 * 4]; O[1] = tO[c01 * 4 + 2]; O[2] = tO[c11 * 4 + 3]; O[3] = tO[c10 * 4 + 1];
      emitQuad(out, 2, col0, true);
    }
  } else {
    for (let k = 0; k < w.d; k++) {
      for (let i = 0; i < w.w; i++) {
        const c = k * w.w + i, y = h[c], x = i - hw, z = k - hd;
        const topColour = groundColour(caps[c], w.backdrop.ground);
        topColors[c] = topColour;
        if (y >= waterY[c] - 0.01) face(2, y, x, z, x + 1, z + 1, topColour, null, -1, true, 1);
      }
      yield k / w.d * 0.2;
    }
    emitTerrainWalls(topColors);
    yield 0.3;
  }
  const boxes = w.boxes, fixed = out, wheels = new Map<Mechanism, MeshOut>();
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.axle) {
      let wheel = wheels.get(b.axle);
      if (!wheel) wheels.set(b.axle, wheel = new MeshOut(512));
      out = wheel;
      turned(b);
      out = fixed;
    } else if (!b.hide) {
      if (nearOut && midOut && b.deco) {
        const dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0;
        const maxD = Math.max(dx, dy, dz), minD = Math.min(dx, dy, dz);
        const midD = dx + dy + dz - maxD - minD;
        // Classify by cross-section (median dimension) so thin trim strips/mouldings cull at distance while big flat facades stay structural.
        out = (maxD <= (b.glow ? 0.35 : 0.65) || (!b.glow && midD <= 0.2 && maxD <= 2.4) || (!b.glow && midD <= 0.14)) ? nearOut
          : !b.glow && ((maxD <= 1.6 && minD <= 0.65) || (midD <= 0.6 && maxD <= 3.5)) ? midOut
          : fixed;
      }
      const start = out.n;
      if (b.rx || b.ry || b.rz) turned(b); else solid(b, i, b.glow ? GLOW : null);
      // Static colours are opaque. Use their spare alpha channel for stiffness.
      if (b.breeze) for (let v = start; v < out.n; v++) out.col[v * 4 + 3] = (1 - b.breeze) * 65535;
      out = fixed;
    }
    if (i % 8 === 7) yield 0.3 + i / boxes.length * 0.45;
  }
  const add = (bw: number, bh: number, bd: number, c: string, x: number, y: number, z: number) => solid({ x0: x - bw / 2, y0: y, z0: z - bd / 2, x1: x + bw / 2, y1: y + bh, z1: z + bd / 2, c }, -1, DAY, false);
  for (const f of w.flags) add(0.16, POLE, 0.16, C.cream, f.x, f.y, f.z);
  const vista = vistaOf(w, texturedGround ? Math.max(w.w, w.d) * 0.5 + 32 : Infinity);
  let far = vista.next();
  while (!far.done) { yield 0.75 + far.value * 0.25; far = vista.next(); }
  const g = rgb(w.palette.ground), M = 420;
  if (!country) for (const [x0, z0, x1, z1] of [[-M, -M, M, -hd], [-M, hd, M, M], [-M, -hd, -hw, hd], [hw, -hd, M, hd]]) face(2, 0, x0, z0, x1, z1, g, DAY, -1, false, 400);
  if (!country) for (const t of w.backdrop.trees) { const k = t.k; add(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', t.x, 0, t.z); add(3 * k, 1.6 * k, 3 * k, '#3f9148', t.x, 2 * k, t.z); add(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', t.x, 3.5 * k, t.z); add(k, 0.8 * k, k, '#66bd5c', t.x, 4.8 * k, t.z); }
  const res = out.done();
  return {
    ...res,
    wheels: Array.from(wheels, ([pivot, mesh]) => ({ ...mesh.done(), motion: pivot })),
    vista: far.value,
    ...(gOut && groundData && lightData && bounceData ? { ground: { w: w.w, d: w.d, data: groundData, lightData, bounceData, mesh: gOut.done() } } : {}),
    ...(nearOut && nearOut.n ? { detailNear: nearOut.done() } : {}),
    ...(midOut && midOut.n ? { detailMid: midOut.done() } : {}),
  };
}
