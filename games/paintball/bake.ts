// Turns a map into one mesh, with how much sky and lamplight reaches each corner worked out once.
import { BEDROCK, CAP, cast, groundAt, type Box, type Hit, type World } from './world.ts';
import { POLE } from './models.ts';
import { C } from './look.ts';
import { cut, type Rect } from './kit.ts';
import { countryOf, groundColour, vistaOf, type Vista } from './land.ts';

/** Ready for the graphics card. Light is red, green, blue from lamps (halved) and then daylight, 0 to 255. `bounce`, on the map itself, is red, green, blue of sunlight off what is near (halved). */
export type Baked = { pos: Float32Array; nor: Int8Array; col: Uint16Array; light: Uint8Array; bounce?: Uint8Array; idx: Uint32Array };
/** A map and the country round it. */
export type Scene = Baked & { vista: Vista };
const linear = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
const rgbs = new Map<string, readonly [number, number, number]>();
/** A colour as the graphics card wants it. */
export function rgb(c: string) {
  let v = rgbs.get(c);
  if (!v) {
    const h = c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c, n = parseInt(h.slice(1), 16);
    rgbs.set(c, v = [linear((n >> 16 & 255) / 255), linear((n >> 8 & 255) / 255), linear((n & 255) / 255)]);
  }
  return v;
}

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
/** Toward the afternoon sun, shared by the shadow map, the sky and the distant hills. */
const west = 30, height = 32, south = 18, sunLength = Math.hypot(west, height, south);
export const SUN = [-west / sunLength, height / sunLength, south / sunLength] as const;
export const sunny = (w: World, x: number, y: number, z: number) => !cast(w, x, y, z, SUN[0], SUN[1], SUN[2], 60);

/** Light leaving a surface that a ray met, as the field's sun and sky light it: its colour, by sun where the sun reaches it and the open sky on its side. */
function glowOf(w: World, h: Hit, sunAt: Map<number, boolean>): readonly [number, number, number] {
  let c: readonly number[];
  if (h.box >= 0) c = rgb(w.boxes[h.box].c);
  else {
    const i = Math.floor(h.x - h.nx * 0.01 + w.w / 2), k = Math.floor(h.z - h.nz * 0.01 + w.d / 2), at = k * w.w + i;
    c = i < 0 || k < 0 || i >= w.w || k >= w.d ? rgb(w.palette.ground) : h.ny > 0 ? groundColour(w.terrain.cap[at], h.x, h.z) : rgb(w.terrain.soil[at]);
  }
  const facing = h.nx * SUN[0] + h.ny * SUN[1] + h.nz * SUN[2];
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
  for (const b of w.boxes) if (b.deco && !b.hide && !b.glow && !b.rx && !b.ry && !b.rz)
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
  const order = boxes.flatMap((b, i) => b.hide || b.rx || b.ry || b.rz ? [] : [i]).sort((i, j) => boxes[i].x0 - boxes[j].x0);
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

/** Yields how far along it is, 0 to 1, as often as it can. */
export function* bake(w: World): Generator<number, Scene> {
  let n = 0, cap = 1 << 16, pos = new Float32Array(cap * 3), nor = new Int8Array(cap * 4), col = new Uint16Array(cap * 4), light = new Uint8Array(cap * 4), bounce = new Uint8Array(cap * 4);
  // What shade() worked out at a place: its light, then its bounce, packed.
  const idx: number[] = [], cache = new Map<number, number>(), shaded: number[] = [], sunAt = new Map<number, boolean>();
  const grow = () => {
    cap *= 2;
    const p = new Float32Array(cap * 3), q = new Int8Array(cap * 4), c = new Uint16Array(cap * 4), l = new Uint8Array(cap * 4), o = new Uint8Array(cap * 4);
    p.set(pos); q.set(nor); c.set(col); l.set(light); o.set(bounce); pos = p; nor = q; col = c; light = l; bounce = o;
  };
  const vert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], l: number, o: number) => {
    if (n === cap) grow();
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    nor[n * 4] = nx * 127; nor[n * 4 + 1] = ny * 127; nor[n * 4 + 2] = nz * 127;
    for (let i = 0; i < 3; i++) col[n * 4 + i] = c[i] * 65535;
    col[n * 4 + 3] = 65535;
    light[n * 4] = l & 255; light[n * 4 + 1] = l >> 8 & 255; light[n * 4 + 2] = l >> 16 & 255; light[n * 4 + 3] = l >>> 24;
    bounce[n * 4] = o & 255; bounce[n * 4 + 1] = o >> 8 & 255; bounce[n * 4 + 2] = o >> 16 & 255;
    return n++;
  };
  const pack = (r: number, g: number, b: number, a: number) => { const q = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))); return (q(r / 2) | q(g / 2) << 8 | q(b / 2) << 16 | q(a) << 24) >>> 0; };
  const DAY = pack(0, 0, 0, 1), GLOW = pack(1.6, 1.6, 1.6, 0);
  /** The light on face `f` at a point, sampled towards the middle of its own piece if the corner is buried. Returns where it is in `shaded`. */
  const shade = (x: number, y: number, z: number, f: number, mx: number, my: number, mz: number): number => {
    const ox = NX[f] * 0.03, oy = NY[f] * 0.03, oz = NZ[f] * 0.03, l = Math.hypot(mx - x, my - y, mz - z) || 1;
    let px = x + ox, py = y + oy, pz = z + oz;
    const a = Math.min(0.02 / l, 1); px += (mx - x) * a; py += (my - y) * a; pz += (mz - z) * a;
    for (let i = 1; i <= 4 && inside(w, px, py, pz); i++) { const u = Math.min(0.9, i * 0.13 / l); px = x + ox + (mx - x) * u; py = y + oy + (my - y) * u; pz = z + oz + (mz - z) * u; }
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
  /** Draws a piece a hair over any edge where its surface goes on, so nothing dark shows through where pieces of different sizes meet. */
  const lap = (f: number, mx: number, my: number, mz: number) => {
    const ax = f >> 1, out = f % 2 ? -0.004 : 0.004;
    M3[0] = mx; M3[1] = my; M3[2] = mz;
    for (let k = 0; k < 3; k++) if (k !== ax) for (const sign of [-1, 1]) {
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
  /** One flat piece. Corners go round counterclockwise as seen from outside. */
  const quad = (f: number, c: readonly number[], flat: number | null) => {
    const mx = (P[0] + P[6]) / 2, my = (P[1] + P[7]) / 2, mz = (P[2] + P[8]) / 2;
    for (let i = 0; i < 4; i++) {
      if (flat !== null) { L[i] = flat; O[i] = 0; continue; }
      const s = shade(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], f, mx, my, mz);
      L[i] = shaded[s]; O[i] = shaded[s + 1];
    }
    const a = n;
    if (flat !== DAY) lap(f, mx, my, mz);
    for (let i = 0; i < 4; i++) vert(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], NX[f], NY[f], NZ[f], c, L[i], O[i]);
    // Split along the diagonal that keeps the shading even.
    if (Math.abs(bright(L[0]) - bright(L[2])) <= Math.abs(bright(L[1]) - bright(L[3]))) idx.push(a, a + 1, a + 2, a, a + 2, a + 3); else idx.push(a + 1, a + 2, a + 3, a + 1, a + 3, a);
  };
  /** A face at `at` along its normal, from (u0, v0) to (u1, v1) on the other two axes, cut into pieces. */
  const face = (f: number, at: number, u0: number, v0: number, u1: number, v1: number, c: readonly number[], flat: number | null, not: number, hide: boolean, seg = 1.25) => {
    const nu = Math.max(1, Math.ceil((u1 - u0) / seg - 0.01)), nv = Math.max(1, Math.ceil((v1 - v0) / seg - 0.01)), ax = f >> 1, pos = f % 2 === 0;
    const put = (i: number, u: number, v: number) => { if (ax === 0) { P[i * 3] = at; P[i * 3 + 1] = u; P[i * 3 + 2] = v; } else if (ax === 1) { P[i * 3] = u; P[i * 3 + 1] = at; P[i * 3 + 2] = v; } else { P[i * 3] = u; P[i * 3 + 1] = v; P[i * 3 + 2] = at; } };
    const e = pos ? 0.012 : -0.012, covered = (u: number, v: number) => (ax === 0 ? filled(at + e, u, v, not) : ax === 1 ? filled(u, at + e, v, not) : filled(u, v, at + e, not));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, p = v0 + (v1 - v0) * j / nv, q = v0 + (v1 - v0) * (j + 1) / nv, g = Math.min(0.02, (b - a) / 4), h = Math.min(0.02, (q - p) / 4);
      if (hide && covered((a + b) / 2, (p + q) / 2) && covered(a + g, p + h) && covered(b - g, p + h) && covered(a + g, q - h) && covered(b - g, q - h)) continue;
      // Axes are (y, z), (x, z) and (x, y), so the middle one turns the other way.
      const piece = (a: number, p: number, b: number, q: number) => { if (pos !== (ax === 1)) { put(0, a, p); put(1, b, p); put(2, b, q); put(3, a, q); } else { put(0, a, p); put(1, a, q); put(2, b, q); put(3, b, p); } quad(f, c, flat); };
      // Where a wall only half covers a side, the rest is cut out exactly, or its edge would show in the joint.
      const over = hide && ax !== 1 && not >= 0 ? walls(ax, at + e, a, p, b, q, not) : [];
      if (over.length) for (const [k, l, m, o] of cut([a, p, b, q], over)) piece(k, l, m, o); else piece(a, p, b, q);
    }
  };
  const shared = sharedFaces(w);
  const solid = (b: Box, i: number, flat: number | null, hide = true) => {
    // The ground over a tunnel is a box too.
    const c = groundColour(b.c, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    const id = b.deco ? -1 : i;
    const side = (f: number, at: number, u: number, v: number, endU: number, endV: number) => {
      const holes = shared.get(i * 6 + f);
      if (!holes) face(f, at, u, v, endU, endV, c, flat, id, hide);
      else for (const r of cut([u, v, endU, endV], holes)) face(f, at, ...r, c, flat, id, hide);
    };
    side(0, b.x1, b.y0, b.z0, b.y1, b.z1); side(1, b.x0, b.y0, b.z0, b.y1, b.z1);
    side(2, b.y1, b.x0, b.z0, b.x1, b.z1); side(3, b.y0, b.x0, b.z0, b.x1, b.z1);
    side(4, b.z1, b.x0, b.y0, b.x1, b.y1); side(5, b.z0, b.x0, b.y0, b.x1, b.y1);
  };
  const turned = (b: Box) => {
    const c = rgb(b.c), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, mz = (b.z0 + b.z1) / 2, from = n, flat = b.glow ? GLOW : DAY;
    solid(b, -1, flat, false);
    const cx = Math.cos(b.rx ?? 0), sx = Math.sin(b.rx ?? 0), cy = Math.cos(b.ry ?? 0), sy = Math.sin(b.ry ?? 0), cz = Math.cos(b.rz ?? 0), sz = Math.sin(b.rz ?? 0);
    const spin = (a: Float32Array | Int8Array, o: number, dx: number, dy: number, dz: number) => {
      let x = a[o] - dx, y = a[o + 1] - dy, z = a[o + 2] - dz, t = x * cz - y * sz;
      y = x * sz + y * cz; x = t; t = x * cy + z * sy; z = z * cy - x * sy; x = t; t = y * cx - z * sx; z = y * sx + z * cx; y = t;
      a[o] = x + dx; a[o + 1] = y + dy; a[o + 2] = z + dz;
    };
    for (let i = from; i < n; i++) { spin(pos, i * 3, mx, my, mz); spin(nor, i * 4, 0, 0, 0); }
    return c;
  };
  const country = countryOf(w), beyond = (x: number, z: number) => (country ? country.block(x, z, 1) : 0);
  const hw = w.w / 2, hd = w.d / 2, { h, cap: caps, soil } = w.terrain;
  // The ground, with the sides of whatever is dug.
  for (let k = 0; k < w.d; k++) {
    for (let i = 0; i < w.w; i++) {
      const c = k * w.w + i, y = h[c], x = i - hw, z = k - hd;
      const topColour = groundColour(caps[c], x + 0.5, z + 0.5);
      face(2, y, x, z, x + 1, z + 1, topColour, null, -1, true, 1);
      const wall = (f: number, at: number, u: number, o: number, bx: number, bz: number) => {
        // This column's side, where its neighbour `o` is lower.
        const low = o < 0 ? beyond(bx, bz) : h[o];
        if (low >= y) return;
        const strip = (a: number, b: number, col: readonly number[]) => { if (b - a > 1e-4) f < 2 ? face(f, at, a, u, b, u + 1, col, null, -1, true, 1.1) : face(f, at, u, a, u + 1, b, col, null, -1, true, 1.1); };
        strip(Math.max(low, y - CAP), y, topColour); strip(Math.max(low, BEDROCK), Math.max(low, y - CAP), rgb(soil[c]));
      };
      wall(0, x + 1, z, i < w.w - 1 ? c + 1 : -1, x + 1.5, z + 0.5); wall(1, x, z, i ? c - 1 : -1, x - 0.5, z + 0.5); wall(4, z + 1, x, k < w.d - 1 ? c + w.w : -1, x + 0.5, z + 1.5); wall(5, z, x, k ? c - w.w : -1, x + 0.5, z - 0.5);
      let top = 0;
      // The side of the land beyond, where a hole runs to the edge of the map.
      if (!i || !k || i === w.w - 1 || k === w.d - 1) {
        if (!i && (top = beyond(x - 0.5, z + 0.5)) > y) face(0, x, y, z, top, z + 1, rgb(soil[c]), null, -1, false, 1.1);
        if (i === w.w - 1 && (top = beyond(x + 1.5, z + 0.5)) > y) face(1, x + 1, y, z, top, z + 1, rgb(soil[c]), null, -1, false, 1.1);
        if (!k && (top = beyond(x + 0.5, z - 0.5)) > y) face(4, z, x, y, x + 1, top, rgb(soil[c]), null, -1, false, 1.1);
        if (k === w.d - 1 && (top = beyond(x + 0.5, z + 1.5)) > y) face(5, z + 1, x, y, x + 1, top, rgb(soil[c]), null, -1, false, 1.1);
      }
    }
    yield k / w.d * 0.3;
  }
  const boxes = w.boxes;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b.hide) { if (b.rx || b.ry || b.rz) turned(b); else solid(b, i, b.glow ? GLOW : null); }
    if (i % 8 === 7) yield 0.3 + i / boxes.length * 0.45;
  }
  const add = (bw: number, bh: number, bd: number, c: string, x: number, y: number, z: number) => solid({ x0: x - bw / 2, y0: y, z0: z - bd / 2, x1: x + bw / 2, y1: y + bh, z1: z + bd / 2, c }, -1, DAY, false);
  for (const f of w.flags) add(0.16, POLE, 0.16, C.cream, f.x, f.y, f.z);
  const vista = vistaOf(w);
  let far = vista.next();
  while (!far.done) { yield 0.75 + far.value * 0.25; far = vista.next(); }
  const g = rgb(w.palette.ground), M = 420;
  if (!country) for (const [x0, z0, x1, z1] of [[-M, -M, M, -hd], [-M, hd, M, M], [-M, -hd, -hw, hd], [hw, -hd, M, hd]]) face(2, 0, x0, z0, x1, z1, g, DAY, -1, false, 400);
  if (!country) for (const t of w.backdrop.trees) { const k = t.k; add(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', t.x, 0, t.z); add(3 * k, 1.6 * k, 3 * k, '#3f9148', t.x, 2 * k, t.z); add(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', t.x, 3.5 * k, t.z); add(k, 0.8 * k, k, '#66bd5c', t.x, 4.8 * k, t.z); }
  return { pos: pos.slice(0, n * 3), nor: nor.slice(0, n * 4), col: col.slice(0, n * 4), light: light.slice(0, n * 4), bounce: bounce.slice(0, n * 4), idx: new Uint32Array(idx), vista: far.value };
}
