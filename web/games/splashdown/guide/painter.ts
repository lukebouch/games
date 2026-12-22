// Paints a page's picture out of the game's own boxes, without the graphics card: a small painter of its own, which works a sliver at a time so that no frame waits for it, and leaves the paper to show round the edges. It knows nothing of the guide, and runs in Node as well.
import { Rig } from '../../../kit/three/rig.ts';

/** A picture, four bytes a dot, clear where the paper shows. */
export type Picture = { w: number; h: number; data: Uint8ClampedArray };
export type Scene = {
  /** Draws whoever it is of, and then what is round them, which may go by how big they came out. */ who(r: Rig): void; round?(r: Rig, size: Size): void;
  /** How much of the picture they fill, 1 being as much as most do. */ fill?: number;
  /** How much higher than the middle they are, of the picture's height. */ up?: number;
  /** The colour of the wash behind it all. */ wash: string;
  /** Nobody has seen it yet: only the shape of it, in this colour. */ blank?: string;
  /** After dark. */ night?: boolean;
  /** Light of its own: colours that nothing dims. */ glows?: ReadonlySet<string>;
};
/** What was drawn first takes up this, in metres: its middle, its lowest, its highest, and half of how long it is over the ground. */
export type Size = { x: number; z: number; low: number; high: number; half: number };

/** How far above level it is looked at from, in radians, and how far off, against how big they are. */
const DOWN = 0.2, AWAY = 6.4;
/** Which way the sun comes from: over the left shoulder. */
const SUN = norm(-0.62, 0.95, -0.55), SKY = 0.58;
const SHADOW = 320, INK = [38, 40, 58] as const;
function norm(x: number, y: number, z: number): readonly [number, number, number] { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

/** Every box there is, twelve numbers of frame and three of size, with its colour. */
class Heap {
  at = new Float32Array(15 * 512); colour: number[] = []; n = 0;
  readonly rig = new Rig((m, w, h, d, c) => {
    if (w * h * d <= 0) return;
    if (this.n * 15 + 15 > this.at.length) { const more = new Float32Array(this.at.length * 2); more.set(this.at); this.at = more; }
    const o = this.n++ * 15; for (let i = 0; i < 12; i++) this.at[o + i] = m[i];
    this.at[o + 12] = w; this.at[o + 13] = h; this.at[o + 14] = d; this.colour.push(rgb(c));
  });
  clear() { this.n = 0; this.colour.length = 0; this.rig.reset(); return this; }
}
const known = new Map<string, number>();
export function rgb(c: string): number {
  let n = known.get(c);
  if (n === undefined) { const h = c.slice(1); n = parseInt(h.length === 3 ? [...h].map(q => q + q).join('') : h.slice(0, 6), 16); known.set(c, n); }
  return n;
}
/** Each of a box's six sides: which axis it is square to, which way it faces, and the two that lie in it. */
const SIDES = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]] as const;
const heap = new Heap(), px = new Float32Array(4), py = new Float32Array(4), pz = new Float32Array(4);
let busy = false;
/** Kept from one picture to the next, and made larger when one asks for it. */
let nears = new Float32Array(0), sides = new Int32Array(0), faces = new Float32Array(0);
const dark = new Float32Array(SHADOW * SHADOW);

/** Fills a four-sided shape whose corners are in `px`, `py` and `pz`, nearest wins, where a bigger `pz` is nearer. */
function fill(w: number, h: number, near: Float32Array, side: Int32Array | null, id: number) {
  let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < 4; i++) { y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]); }
  // How its depth goes across and down, which is even as one over it is what is kept.
  const ax = px[1] - px[0], ay = py[1] - py[0], az = pz[1] - pz[0], bx = px[3] - px[0], by = py[3] - py[0], bz = pz[3] - pz[0], det = ax * by - ay * bx; if (Math.abs(det) < 1e-9) return;
  const gx = (az * by - bz * ay) / det, gy = (bz * ax - az * bx) / det;
  for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y <= Math.min(h - 1, Math.floor(y1 - 0.5)); y++) {
    const m = y + 0.5; let l = Infinity, r = -Infinity;
    for (let i = 0; i < 4; i++) { const j = (i + 1) & 3, a = py[i], b = py[j]; if (a === b || m < Math.min(a, b) || m > Math.max(a, b)) continue; const x = px[i] + (px[j] - px[i]) * (m - a) / (b - a); if (x < l) l = x; if (x > r) r = x; }
    const from = Math.max(0, Math.ceil(l - 0.5)), to = Math.min(w - 1, Math.floor(r - 0.5)); let z = pz[0] + gx * (from + 0.5 - px[0]) + gy * (m - py[0]);
    for (let x = from, o = y * w + from; x <= to; x++, o++, z += gx) if (z > near[o]) { near[o] = z; if (side) side[o] = id; }
  }
}

/**
 * Paints one `w` dots by `h`. Each `yield` is a good place to stop for now, and the picture is what it returns.
 * Only one is painted at a time, as they share a heap. Whoever stops one half way calls its `return`.
 */
export function* paint(s: Scene, w: number, h: number): Generator<void, Picture> {
  if (busy) throw new Error('One picture at a time.');
  busy = true;
  try {
    const { at, colour } = (s.who(heap.clear().rig), heap), mine = heap.n, size: Size = { x: 0, z: 0, low: Infinity, high: -Infinity, half: 0 };
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const corner = (o: number, k: number, all: Float32Array, i: number) => all[o + 9 + i] + (all[o + i] * (k & 1 ? 1 : -1) * all[o + 12] + all[o + 3 + i] * (k & 2 ? 1 : -1) * all[o + 13] + all[o + 6 + i] * (k & 4 ? 1 : -1) * all[o + 14]) / 2;
    for (let i = 0; i < mine; i++) for (let k = 0; k < 8; k++) { const x = corner(i * 15, k, at, 0), y = corner(i * 15, k, at, 1), z = corner(i * 15, k, at, 2); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); size.low = Math.min(size.low, y); size.high = Math.max(size.high, y); }
    size.x = (x0 + x1) / 2; size.z = (z0 + z1) / 2; size.half = Math.max(x1 - x0, z1 - z0) / 2;
    s.round?.(heap.rig.reset(), size); yield;

    // From in front and a little above, far enough off that nothing looks bent. It is all twice the size it ends up, to be smoothed down.
    const W = w * 2, H = h * 2, all = heap.at, n = heap.n, cy = Math.cos(DOWN), sy = Math.sin(DOWN), mx = size.x, my = (size.low + size.high) / 2, mz = size.z, big = Math.max(size.half, (size.high - size.low) / 2, 0.01), off = big * AWAY * 1.6;
    const see = (x: number, y: number, z: number, i: number) => { const a = x - mx, b = y - my, c = z - mz, u = b * cy + c * sy, v = off + (c * cy - b * sy); pz[i] = 1 / v; px[i] = -a / v; py[i] = -u / v; };
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (let i = 0; i < mine; i++) for (let k = 0; k < 8; k++) { see(corner(i * 15, k, all, 0), corner(i * 15, k, all, 1), corner(i * 15, k, all, 2), 0); l = Math.min(l, px[0]); r = Math.max(r, px[0]); t = Math.min(t, py[0]); b = Math.max(b, py[0]); }
    const zoom = Math.min(W * 0.64 / (r - l), H * 0.64 / (b - t)) * (s.fill ?? 1), ox = W / 2 - (l + r) / 2 * zoom, oy = H * (0.5 - (s.up ?? 0)) - (t + b) / 2 * zoom;
    if (nears.length < W * H) { nears = new Float32Array(W * H); sides = new Int32Array(W * H); }
    const near = nears.fill(0, 0, W * H), side = sides.fill(-1, 0, W * H);
    for (let i = 0; i < n; i++) {
      const o = i * 15;
      for (let f = 0; f < 6; f++) {
        const [a, way, p, q] = SIDES[f], nx = all[o + a * 3] * way, ny = all[o + a * 3 + 1] * way, nz = all[o + a * 3 + 2] * way, e = all[o + 12 + a] / 2, x = all[o + 9] + nx * e, y = all[o + 10] + ny * e, z = all[o + 11] + nz * e;
        // Only those that face this way: from its middle to where it is looked at from.
        if (nx * (mx - x) + ny * (my + off * sy - y) + nz * (mz - off * cy - z) <= 0) continue;
        const hp = all[o + 12 + p] / 2, hq = all[o + 12 + q] / 2;
        for (let k = 0; k < 4; k++) { const u = (k === 0 || k === 3 ? -1 : 1) * hp, v = (k < 2 ? -1 : 1) * hq; see(x + all[o + p * 3] * u + all[o + q * 3] * v, y + all[o + p * 3 + 1] * u + all[o + q * 3 + 1] * v, z + all[o + p * 3 + 2] * u + all[o + q * 3 + 2] * v, k); px[k] = px[k] * zoom + ox; py[k] = py[k] * zoom + oy; }
        fill(W, H, near, side, i * 6 + f);
      }
      if (i % 24 === 23) yield;
    }
    // The same again from the sun, for what is in the shade.
    const span = Math.max(size.half, size.high - size.low) * 1.9, [lx, ly, lz] = SUN, ax = norm(lz, 0, -lx), bx = [ly * ax[2] - lz * ax[1], lz * ax[0] - lx * ax[2], lx * ax[1] - ly * ax[0]] as const;
    dark.fill(-Infinity);
    const from = (x: number, y: number, z: number, i: number) => { const p = x - mx, q = y - my, u = z - mz; px[i] = ((p * ax[0] + q * ax[1] + u * ax[2]) / span + 1) * SHADOW / 2; py[i] = ((p * bx[0] + q * bx[1] + u * bx[2]) / span + 1) * SHADOW / 2; pz[i] = p * lx + q * ly + u * lz; };
    for (let i = 0; i < n; i++) {
      const o = i * 15;
      for (let f = 0; f < 6; f++) {
        const [a, way, p, q] = SIDES[f], nx = all[o + a * 3] * way, ny = all[o + a * 3 + 1] * way, nz = all[o + a * 3 + 2] * way; if (nx * lx + ny * ly + nz * lz <= 0) continue;
        const e = all[o + 12 + a] / 2, hp = all[o + 12 + p] / 2, hq = all[o + 12 + q] / 2;
        for (let k = 0; k < 4; k++) { const u = (k === 0 || k === 3 ? -1 : 1) * hp, v = (k < 2 ? -1 : 1) * hq; from(all[o + 9] + nx * e + all[o + p * 3] * u + all[o + q * 3] * v, all[o + 10] + ny * e + all[o + p * 3 + 1] * u + all[o + q * 3 + 1] * v, all[o + 11] + nz * e + all[o + p * 3 + 2] * u + all[o + q * 3 + 2] * v, k); }
        fill(SHADOW, SHADOW, dark, null, 0);
      }
      if (i % 40 === 39) yield;
    }
    // The light on each side, worked out once.
    if (faces.length < n * 30) faces = new Float32Array(n * 30);
    const face = faces;
    for (let i = 0; i < n; i++) for (let f = 0; f < 6; f++) { const o = i * 15, [a, way] = SIDES[f], k = Math.hypot(all[o + a * 3], all[o + a * 3 + 1], all[o + a * 3 + 2]) || 1, nx = all[o + a * 3] * way / k, ny = all[o + a * 3 + 1] * way / k, nz = all[o + a * 3 + 2] * way / k, q = (i * 6 + f) * 5; face[q] = Math.max(0, nx * lx + ny * ly + nz * lz); face[q + 1] = SKY + 0.17 * ny - 0.07 * nz + 0.05 * nx; face[q + 2] = nx * big * 0.03; face[q + 3] = ny * big * 0.03; face[q + 4] = nz * big * 0.03; }
    // Looked up a little way off the side, or it would be in its own shade.
    const lit = (x: number, y: number) => { const o = y * W + x, q = side[o] * 5, v = 1 / near[o], a = -(x + 0.5 - ox) / zoom * v, u = -(y + 0.5 - oy) / zoom * v, c = v - off; from(mx + a + face[q + 2], my + u * cy - c * sy + face[q + 3], mz + u * sy + c * cy + face[q + 4], 0); let on = 0; const X = px[0] - 0.5, Y = py[0] - 0.5, z = pz[0] + big * 0.012; for (let i = 0; i < 4; i++) { const p = Math.round(X + (i & 1) - 0.5), q = Math.round(Y + (i >> 1) - 0.5); if (p < 0 || q < 0 || p >= SHADOW || q >= SHADOW || dark[q * SHADOW + p] <= z) on++; } return on / 4; };
    // Dots, four to one, over the wash. A line of ink goes round whoever it is of, and a thin one round the rest.
    const out: Picture = { w, h, data: new Uint8ClampedArray(w * h * 4) }, back = rgb(s.wash), blank = s.blank ? rgb(s.blank) : -1, deep = off * off / big, glow = new Set([...(s.glows ?? [])].map(rgb));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let k = 0; k < 4; k++) {
          const X = x * 2 + (k & 1), Y = y * 2 + (k >> 1), o = Y * W + X, id = side[o];
          let cr: number, cg: number, cb: number, a = 1;
          if (id < 0) {
            // The wash: a blot of thin colour, darker where it dried at its edge.
            const u = (X / W - 0.5) * 2, v = (Y / H - 0.47) * 2, turn = Math.atan2(v, u), edge = 0.86 + 0.05 * Math.sin(turn * 3 + 1) + 0.035 * Math.sin(turn * 7 + 2) + 0.02 * Math.sin(turn * 13), d = Math.hypot(u, v * 1.04) / edge;
            a = d > 1 ? 0 : (0.4 + 0.2 * Math.max(0, d - 0.86) / 0.14 + 0.07 * Math.sin(u * 5 + Math.sin(v * 4) * 2) - 0.13 * v) * (s.night ? 1.9 : 1) * Math.min(1, (1 - d) * 26); cr = back >> 16; cg = back >> 8 & 255; cb = back & 255;
          } else {
            const c = colour[id / 6 | 0], who = id < mine * 6, shine = glow.has(c), sun = shine || face[id * 5] <= 0 ? +shine : lit(X, Y), of = shine ? 1.06 : face[id * 5 + 1] + face[id * 5] * 0.46 * sun, warm = shine ? 1 : 0.97 + 0.05 * sun;
            cr = (c >> 16) * of * warm; cg = (c >> 8 & 255) * of; cb = (c & 255) * of * (shine ? 1 : 1.06 - 0.09 * sun);
            if (s.night && !shine) { const g = cr * 0.3 + cg * 0.55 + cb * 0.15; cr = cr * 0.14 + g * 0.12; cg = cg * 0.18 + g * 0.16; cb = cb * 0.24 + g * 0.3 + 12; }
            if (blank >= 0) { if (who) { cr = blank >> 16; cg = blank >> 8 & 255; cb = blank & 255; } else { const g = (cr * 0.3 + cg * 0.55 + cb * 0.15) / 255; cr = 206 + 44 * g; cg = 190 + 50 * g; cb = 150 + 64 * g; } }
            // Where it is suddenly further off next to it, there is an edge.
            let ink = 0; const z = near[o];
            for (const [i, j] of ROUND) { const p = X + i, q = Y + j; if (p < 0 || q < 0 || p >= W || q >= H) continue; const e = q * W + p, m = side[e]; if (who ? m < 0 || m >= mine * 6 && z > near[e] : m < 0) ink = Math.max(ink, who ? 0.86 : 0.5); else if (z - near[e] > 0.075 / deep * (who ? 1 : 3)) ink = Math.max(ink, who ? 0.42 : 0.2); }
            if (blank >= 0) ink *= who ? 0 : 0.3;
            cr += (INK[0] - cr) * ink; cg += (INK[1] - cg) * ink; cb += (INK[2] - cb) * ink;
          }
          R += cr * a; G += cg * a; B += cb * a; A += a;
        }
        if (A <= 0) continue;
        const o = (y * w + x) * 4; out.data[o] = R / A; out.data[o + 1] = G / A; out.data[o + 2] = B / A; out.data[o + 3] = A / 4 * 255;
      }
      if (y % 6 === 5) yield;
    }
    return out;
  } finally { busy = false; }
}
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** The whole of it at once, for whoever is in no hurry. */
export function painted(s: Scene, w: number, h: number): Picture { const g = paint(s, w, h); for (;;) { const q = g.next(); if (q.done) return q.value; } }
