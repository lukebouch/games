// Draws a treasure sketch: the island itself from somewhere on it, in ink and pencil on old paper, with a red cross on
// the ground.
// It draws from the world's own boxes and ground without the graphics card, a sliver at a time so that no frame waits
// for it, and comes out the same on every device. It knows nothing of hunts, and runs in Node as well.
import { groundAt, type Box, type World } from '../../../engine/world.ts';

/**
 * Where a sketch is drawn from: an eye, the way it looks, how much it takes in (the tangent of half its height), and
 * where the cross goes on the ground.
 */
export type Aim = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  wide: number;
  cross: { x: number; y: number; z: number };
  /** Which paper, and how the hand shook. */ seed: number;
};
/** A picture, four bytes a dot, clear where the paper has been torn away. */
export type Picture = { w: number; h: number; data: Uint8ClampedArray };

/** How far off anything is drawn, in metres, and the least it may come out, in dots, to be worth drawing. */
const FURTHEST = 460;
const LEAST = 1.1;
const NEAR = 0.35;
/** What a surface is, for how it is drawn. */
export const SKY = 0;
export const WALL = 1;
export const LEAF = 2;
export const LAND = 3;
export const WATER = 4;

// ---- Everything there is to draw, by where it is
const CELL = 16;
type Index = {
  across: number;
  down: number;
  cells: number[][];
  /** The middle of each box, and how far its corners are from there. */ at: Float32Array;
};
const indexes = new WeakMap<Box[], Index>();
/** Which boxes stand in each square of 16 metres. Kept for as long as the world is. */
function* indexOf(w: World): Generator<void, Index> {
  const had = indexes.get(w.boxes);
  if (had) return had;
  const across = Math.ceil(w.w / CELL);
  const down = Math.ceil(w.d / CELL);
  const cells: number[][] = Array.from({ length: across * down }, () => []);
  const at = new Float32Array(w.boxes.length * 4);
  for (let i = 0; i < w.boxes.length; i++) {
    const b = w.boxes[i];
    at[i * 4] = (b.x0 + b.x1) / 2;
    at[i * 4 + 1] = (b.y0 + b.y1) / 2;
    at[i * 4 + 2] = (b.z0 + b.z1) / 2;
    at[i * 4 + 3] = Math.sqrt((b.x1 - b.x0) ** 2 + (b.y1 - b.y0) ** 2 + (b.z1 - b.z0) ** 2) / 2;
    if (!b.hide)
      cells[
        Math.max(0, Math.min(down - 1, Math.floor(((b.z0 + b.z1) / 2 + w.d / 2) / CELL))) * across +
          Math.max(0, Math.min(across - 1, Math.floor(((b.x0 + b.x1) / 2 + w.w / 2) / CELL)))
      ].push(i);
    if (i % 12000 === 11999) yield;
  }
  const all = { across, down, cells, at };
  indexes.set(w.boxes, all);
  return all;
}

// ---- Colour as tone
const tones = new Map<string, number>();
/** How light a colour is, 0 to 1, as the eye has it. */
function toneOf(c: string): number {
  let t = tones.get(c);
  if (t === undefined) {
    const h = c.slice(1);
    const n = parseInt(h.length === 3 ? [...h].map(q => q + q).join('') : h.slice(0, 6), 16);
    tones.set(c, (t = ((n >> 16) * 0.32 + ((n >> 8) & 255) * 0.56 + (n & 255) * 0.12) / 255));
  }
  return t;
}
/** Leaves and grasses: whatever the wind moves that isn't cloth, by its colour. */
const leaves = new Map<string, boolean>();
export function isLeaf(c: string): boolean {
  let l = leaves.get(c);
  if (l === undefined) {
    const h = c.slice(1);
    const n = parseInt(h.length === 3 ? [...h].map(q => q + q).join('') : h.slice(0, 6), 16);
    const r = n >> 16;
    const g = (n >> 8) & 255;
    const b = n & 255;
    leaves.set(c, (l = (g > b * 1.12 && g > r * 0.92) || (r > 150 && g < r * 0.75 && b < g)));
  }
  return l;
}

// ---- A shaky hand
/** Smooth noise, -1 to 1, that never repeats anywhere near by. */
function hash(x: number, y: number) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
function noise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const s = u * u * (3 - 2 * u);
  const t = v * v * (3 - 2 * v);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
}

/** Fills flat shapes into buffers of a size, the nearest of them winning. */
export class Raster {
  readonly near: Float32Array;
  readonly face: Uint8Array;
  readonly tone: Uint8Array;
  readonly kind: Uint8Array;
  readonly part: Uint32Array;
  /** The shape being filled: across, down, and one over how far off (or for a shade, how near the sun). */
  readonly px = new Float64Array(12);
  readonly py = new Float64Array(12);
  readonly pz = new Float64Array(12);
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number, full: boolean) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.near = new Float32Array(n);
    this.face = new Uint8Array(full ? n : 0);
    this.tone = new Uint8Array(full ? n : 0);
    this.kind = new Uint8Array(full ? n : 0);
    this.part = new Uint32Array(full ? n : 0);
  }
  fill(n: number, face: number, tone: number, kind: number, part: number) {
    const { px, py, pz, w, h, near } = this;
    const full = kind !== SKY;
    // The plane it lies in, from whichever corner makes the widest angle.
    let gx = 0;
    let gy = 0;
    let best = 1e-7;
    for (let i = 1; i < n - 1; i++) {
      const ax = px[i] - px[0];
      const ay = py[i] - py[0];
      const az = pz[i] - pz[0];
      const bx = px[i + 1] - px[0];
      const by = py[i + 1] - py[0];
      const bz = pz[i + 1] - pz[0];
      const det = ax * by - ay * bx;
      if (Math.abs(det) > best) {
        best = Math.abs(det);
        gx = (az * by - bz * ay) / det;
        gy = (bz * ax - az * bx) / det;
      }
    }
    if (best <= 1e-7) return;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      if (py[i] < y0) y0 = py[i];
      if (py[i] > y1) y1 = py[i];
    }
    const top = Math.max(0, Math.ceil(y0 - 0.5));
    const end = Math.min(h - 1, Math.floor(y1 - 0.5));
    for (let y = top; y <= end; y++) {
      const m = y + 0.5;
      let l = Infinity;
      let r = -Infinity;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const a = py[i];
        const b = py[j];
        if (a === b || (m < a && m < b) || (m > a && m > b)) continue;
        const x = px[i] + ((px[j] - px[i]) * (m - a)) / (b - a);
        if (x < l) l = x;
        if (x > r) r = x;
      }
      const from = Math.max(0, Math.ceil(l - 0.5));
      const to = Math.min(w - 1, Math.floor(r - 0.5));
      let z = pz[0] + gx * (from + 0.5 - px[0]) + gy * (m - py[0]);
      for (let x = from, o = y * w + from; x <= to; x++, o++, z += gx) {
        if (z > near[o]) {
          near[o] = z;
          if (full) {
            this.face[o] = face;
            this.tone[o] = tone;
            this.kind[o] = kind;
            this.part[o] = part;
          }
        }
      }
    }
  }
}
/** The six ways a side can face, and its corners as which end of each axis it is at. */
const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;
const CORNERS = [
  [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
  [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0],
  [0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
  [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
  [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0],
] as const;

/** How wide and high the shade of things is worked out, in dots, and how far it reaches, in metres. */
const SHADE = 900;
const SHADED = 75;

/**
 * What is seen from there, `w` dots by `h`, not yet drawn: how near everything is, which way it faces, how light it is
 * and what it is.
 */
export type Plot = { page: Raster; lens: Lens };
/**
 * What a plot may leave out: `shaded` is false for nothing to be worked out of the sun, `far` is how far off anything
 * is looked at, in metres, and with `only` it is those boxes by themselves, on no ground at all.
 */
type Less = { shaded?: boolean; far?: number; only?: readonly number[] };
export function* plot(
  world: World,
  aim: Aim,
  w: number,
  h: number,
  { shaded = true, far: FAR = FURTHEST, only }: Less = {},
): Generator<void, Plot> {
  const index = yield* indexOf(world);
  const eye = aim;
  const cy = Math.cos(aim.yaw);
  const sy = Math.sin(aim.yaw);
  const cp = Math.cos(aim.pitch);
  const sp = Math.sin(aim.pitch);
  const zoom = h / 2 / aim.wide;
  const half = (aim.wide * w) / h;
  // Yaw 0 looks north and grows to the left, as people's do.
  const fx = -sy * cp;
  const fy = sp;
  const fz = -cy * cp;
  const rx = cy;
  const rz = -sy;
  const ux = sy * sp;
  const uy = cp;
  const uz = cy * sp;
  const page = new Raster(w, h, true);
  const qx = new Float64Array(8);
  const qy = new Float64Array(8);
  const qz = new Float64Array(8);
  /** The light comes over the left shoulder of whoever draws, wherever they look, as it should in a drawing. */
  const la = aim.yaw + 0.95;
  const ly = 0.72;
  const lf = Math.sqrt(1 - ly * ly);
  const lx = Math.sin(la) * lf;
  const lz = Math.cos(la) * lf;
  const shade = new Raster(shaded ? SHADE : 0, shaded ? SHADE : 0, false);
  const span = SHADED;
  const cx = aim.x + fx * span * 0.62;
  const cz = aim.z + fz * span * 0.62;
  const sxx = lz / lf;
  const sxz = -lx / lf;
  const bx = ly * sxz;
  const by = lz * sxx - lx * sxz;
  const bz = -ly * sxx;
  shade.near.fill(-1e9);
  const cyy = groundAt(world, cx, cz);
  /** One side: `n` corners in the view's own axes in qx, qy and qz, clipped at the near plane and drawn. */
  const put = (n: number, face: number, tone: number, kind: number, part: number) => {
    const { px, py, pz } = page;
    let m = 0;
    let front = 0;
    for (let i = 0; i < n; i++) {
      if (qz[i] > NEAR) front++;
    }
    if (!front) return;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = qz[j] > NEAR;
      const b = qz[i] > NEAR;
      if (a !== b) {
        const t = (NEAR - qz[j]) / (qz[i] - qz[j]);
        const iz = 1 / NEAR;
        px[m] = w / 2 + (qx[j] + (qx[i] - qx[j]) * t) * iz * zoom;
        py[m] = h / 2 - (qy[j] + (qy[i] - qy[j]) * t) * iz * zoom;
        pz[m++] = iz;
      }
      if (b) {
        const iz = 1 / qz[i];
        px[m] = w / 2 + qx[i] * iz * zoom;
        py[m] = h / 2 - qy[i] * iz * zoom;
        pz[m++] = iz;
      }
    }
    page.fill(m, face, tone, kind, part);
  };
  const corner = (i: number, x: number, y: number, z: number) => {
    const a = x - eye.x;
    const b = y - eye.y;
    const c = z - eye.z;
    qx[i] = a * rx + c * rz;
    qy[i] = a * ux + b * uy + c * uz;
    qz[i] = a * fx + b * fy + c * fz;
  };
  const sunned = (i: number, x: number, y: number, z: number) => {
    const a = x - cx;
    const b = y - cyy;
    const c = z - cz;
    shade.px[i] = (((a * sxx + c * sxz) / span + 1) * SHADE) / 2;
    shade.py[i] = (((a * bx + b * by + c * bz) / span + 1) * SHADE) / 2;
    shade.pz[i] = a * lx + b * ly + c * lz;
  };
  const slack = Math.sqrt(1 + half * half + aim.wide * aim.wide);
  /** Whether something round is in the view at all, and big enough in it to matter. */
  const seen = (x: number, y: number, z: number, r: number, least: number) => {
    const a = x - eye.x;
    const b = y - eye.y;
    const c = z - eye.z;
    const far = a * fx + b * fy + c * fz;
    if (far < -r || far > FAR + r || r * zoom < least * Math.max(1, far)) return false;
    return (
      Math.abs(a * rx + c * rz) < far * half + r * slack + 1 &&
      Math.abs(a * ux + b * uy + c * uz) < far * aim.wide + r * slack + 1
    );
  };

  // ---- What stands there
  const v = new Float64Array(24);
  let n = 0;
  const stand = (id: number, inView: boolean, casts: boolean) => {
    const o4 = id * 4;
    const X = index.at[o4];
    const Y = index.at[o4 + 1];
    const Z = index.at[o4 + 2];
    const r = index.at[o4 + 3];
    const drawn = inView && seen(X, Y, Z, r, LEAST);
    const near = casts && r > 0.22;
    if (!drawn && !near) return;
    const b = world.boxes[id];
    const dx = b.x1 - b.x0;
    const dy = b.y1 - b.y0;
    const dz = b.z1 - b.z0;
    const dark = near && !b.glow;
    const turned = !!(b.rx || b.ry || b.rz);
    let m00 = 1;
    let m01 = 0;
    let m02 = 0;
    let m10 = 0;
    let m11 = 1;
    let m12 = 0;
    let m20 = 0;
    let m21 = 0;
    let m22 = 1;
    if (turned) {
      const A = b.rx ?? 0;
      const B = b.ry ?? 0;
      const C = b.rz ?? 0;
      const ca = Math.cos(A);
      const sa = Math.sin(A);
      const cb = Math.cos(B);
      const sb = Math.sin(B);
      const cc = Math.cos(C);
      const sc = Math.sin(C);
      const turn = (x: number, y: number, z: number): [number, number, number] => {
        let t = x;
        if (b.xFirst) {
          t = y;
          y = t * ca - z * sa;
          z = t * sa + z * ca;
        } else {
          t = x;
          x = t * cc - y * sc;
          y = t * sc + y * cc;
        }
        t = x;
        x = t * cb + z * sb;
        z = z * cb - t * sb;
        if (b.xFirst) {
          t = x;
          x = t * cc - y * sc;
          y = t * sc + y * cc;
        } else {
          t = y;
          y = t * ca - z * sa;
          z = t * sa + z * ca;
        }
        return [x, y, z];
      };
      [m00, m10, m20] = turn(1, 0, 0);
      [m01, m11, m21] = turn(0, 1, 0);
      [m02, m12, m22] = turn(0, 0, 1);
    }
    const leaf = !!(b.veil || b.breeze) && isLeaf(b.c);
    const tone = Math.round(toneOf(b.c) * 255);
    const roof = b.top ? Math.round(toneOf(b.top) * 255) : tone;
    for (let q = 0; q < 8; q++) {
      const x = (q & 1 ? dx : -dx) / 2;
      const y = (q & 2 ? dy : -dy) / 2;
      const z = (q & 4 ? dz : -dz) / 2;
      v[q * 3] = X + m00 * x + m01 * y + m02 * z;
      v[q * 3 + 1] = Y + m10 * x + m11 * y + m12 * z;
      v[q * 3 + 2] = Z + m20 * x + m21 * y + m22 * z;
    }
    for (let f = 0; f < 6; f++) {
      const [a, e, c] = SIDES[f];
      const nx = m00 * a + m01 * e + m02 * c;
      const ny = m10 * a + m11 * e + m12 * c;
      const nz = m20 * a + m21 * e + m22 * c;
      const half_ = (a ? dx : e ? dy : dz) / 2;
      const l = CORNERS[f];
      if (drawn && nx * (eye.x - X) + ny * (eye.y - Y) + nz * (eye.z - Z) > half_) {
        for (let q = 0; q < 4; q++) {
          const o = (l[q * 3] + l[q * 3 + 1] * 2 + l[q * 3 + 2] * 4) * 3;
          corner(q, v[o], v[o + 1], v[o + 2]);
        }
        put(4, faceOf(nx, ny, nz), f === 2 ? roof : tone, leaf ? LEAF : WALL, id + 1);
      }
      if (dark && nx * lx + ny * ly + nz * lz > 0) {
        for (let q = 0; q < 4; q++) {
          const o = (l[q * 3] + l[q * 3 + 1] * 2 + l[q * 3 + 2] * 4) * 3;
          sunned(q, v[o], v[o + 1], v[o + 2]);
        }
        shade.fill(4, 0, 0, SKY, 0);
      }
    }
  };
  if (only) {
    for (const id of only) stand(id, true, false);
  } else {
    for (let k = 0; k < index.down; k++) {
      for (let i = 0; i < index.across; i++) {
        const mx = (i + 0.5) * CELL - world.w / 2;
        const mz = (k + 0.5) * CELL - world.d / 2;
        const off = Math.hypot(mx - eye.x, mz - eye.z);
        const ahead = (mx - eye.x) * fx + (mz - eye.z) * fz;
        const inView =
          off < FAR + CELL &&
          ahead > -CELL * 2.5 &&
          Math.abs((mx - eye.x) * rx + (mz - eye.z) * rz) < Math.max(0, ahead) * half * 1.25 + CELL * 3;
        const casts = shaded && Math.hypot(mx - cx, mz - cz) < span * 1.3;
        if (inView || casts) {
          for (const id of index.cells[k * index.across + i]) {
            stand(id, inView, casts);
            if (++n % 500 === 0) yield;
          }
        }
      }
    }
  }
  /** Whether the sun gets to a place. */
  const light = (x: number, y: number, z: number) => {
    const a = x - cx;
    const b = y - cyy;
    const c = z - cz;
    const X = (((a * sxx + c * sxz) / span + 1) * SHADE) / 2;
    const Y = (((a * bx + b * by + c * bz) / span + 1) * SHADE) / 2;
    const i = Math.floor(X);
    const j = Math.floor(Y);
    return i < 1 || j < 1 || i >= SHADE - 1 || j >= SHADE - 1
      ? 1
      : shade.near[j * SHADE + i] <= a * lx + b * ly + c * lz + 0.25
        ? 1
        : 0;
  };
  const lens: Lens = { aim, w, h, zoom, fx, fy, fz, rx, rz, ux, uy, uz, light, lx, ly, lz };
  if (only) return { page, lens };
  yield;

  // ---- The ground, a run of level columns at a time, and its steps
  const { h: H, cap } = world.terrain;
  const W = world.w;
  const D = world.d;
  const hw = W / 2;
  const hd = D / 2;
  const k0 = Math.max(0, Math.floor(eye.z - FAR + hd));
  const k1 = Math.min(D - 1, Math.floor(eye.z + FAR + hd));
  // Only what lies in the wedge that is looked into, from a little behind the eye, or near enough to throw a shade
  // there.
  const ahead = Math.hypot(fx, fz) || 1;
  const gx = fx / ahead;
  const gz = fz / ahead;
  const open = half * 1.35 + 0.1;
  const tx = eye.x - gx * 9;
  const tz = eye.z - gz * 9;
  const far = FAR + 12;
  const wedge = [
    tx,
    tz,
    tx + (gx + rx * open) * far,
    tz + (gz + rz * open) * far,
    tx + (gx - rx * open) * far,
    tz + (gz - rz * open) * far,
  ];
  for (let k = k0; k <= k1; k++) {
    const z = k - hd;
    let lo = Infinity;
    let hi = -Infinity;
    for (let a = 0, b = 4; a < 6; b = a, a += 2) {
      const za = wedge[a + 1];
      const zb = wedge[b + 1];
      if (za > z - 1 && za < z + 2) {
        lo = Math.min(lo, wedge[a]);
        hi = Math.max(hi, wedge[a]);
      }
      for (const at of [z - 1, z + 2]) {
        if (za > at !== zb > at) {
          const x = wedge[a] + ((wedge[b] - wedge[a]) * (at - za)) / (zb - za);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      }
    }
    if (shaded && Math.abs(z - cz) < span * 1.3) {
      lo = Math.min(lo, cx - span * 1.3);
      hi = Math.max(hi, cx + span * 1.3);
    }
    const last = Math.min(W, Math.ceil(hi + hw) + 1);
    for (let i = Math.max(0, Math.floor(lo + hw) - 1); i < last;) {
      const c = k * W + i;
      const y = H[c];
      const from = i;
      const tone = cap[c];
      while (i < last && H[k * W + i] === y && cap[k * W + i] === tone && i - from < 24) i++;
      const x0 = from - hw;
      const x1 = i - hw;
      const mx = (x0 + x1) / 2;
      const r = (x1 - x0) / 2 + 0.8;
      const t = Math.round(toneOf(tone) * 255);
      const inSight = seen(mx, y, z + 0.5, r + 2, 0.9);
      if (inSight && y < eye.y) {
        corner(0, x0, y, z);
        corner(1, x1, y, z);
        corner(2, x1, y, z + 1);
        corner(3, x0, y, z + 1);
        put(4, 2, t, LAND, 0);
      }
      const casts = shaded && Math.hypot(mx - cx, z - cz) < span * 1.3 + r;
      if (casts) {
        sunned(0, x0, y, z);
        sunned(1, x1, y, z);
        sunned(2, x1, y, z + 1);
        sunned(3, x0, y, z + 1);
        shade.fill(4, 0, 0, SKY, 0);
      }
      if (!inSight && !casts) continue;
      // The steps down from it: to the west and east at its ends, and to the north and south all along.
      const side = (x: number, X: number, zz: number, Z: number, low: number, f: number, toward: number) => {
        if (low >= y) return;
        if (inSight && toward > 0) {
          corner(0, x, low, zz);
          corner(1, X, low, Z);
          corner(2, X, y, Z);
          corner(3, x, y, zz);
          put(4, f, Math.round(t * 0.82), LAND, 0);
        }
        if (casts && SIDES[f][0] * lx + SIDES[f][2] * lz > 0) {
          sunned(0, x, low, zz);
          sunned(1, X, low, Z);
          sunned(2, X, y, Z);
          sunned(3, x, y, zz);
          shade.fill(4, 0, 0, SKY, 0);
        }
      };
      side(x0, x0, z, z + 1, from ? H[c - 1] : -9, 1, x0 - eye.x);
      side(x1, x1, z, z + 1, i < W ? H[k * W + i] : -9, 0, eye.x - x1);
      for (const [d, f] of [
        [-1, 5],
        [1, 4],
      ] as const) {
        const row = k + d;
        const Zz = d < 0 ? z : z + 1;
        const toward = d < 0 ? Zz - eye.z : eye.z - Zz;
        for (let q = from; q < i;) {
          const low = row >= 0 && row < D ? H[row * W + q] : -9;
          const s = q;
          while (q < i && (row >= 0 && row < D ? H[row * W + q] : -9) === low) q++;
          side(s - hw, q - hw, Zz, Zz, low, f, toward);
        }
      }
    }
    if (k % 12 === 11) yield;
  }
  yield;

  // ---- Water, and the open sea past the edge of the map
  for (const q of world.water) {
    if (
      !q.deep &&
      q.y < eye.y &&
      seen((q.x0 + q.x1) / 2, q.y, (q.z0 + q.z1) / 2, Math.hypot(q.x1 - q.x0, q.z1 - q.z0) / 2, 0.5)
    ) {
      corner(0, q.x0, q.y, q.z0);
      corner(1, q.x1, q.y, q.z0);
      corner(2, q.x1, q.y, q.z1);
      corner(3, q.x0, q.y, q.z1);
      put(4, 2, 190, WATER, 0);
    }
  }
  const deep = world.deeps?.[0];
  if (deep) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Down along each line of sight to the level of the sea.
        const vy = fy + (uy * (h / 2 - y - 0.5)) / zoom;
        if (vy >= -1e-4) continue;
        const far = (deep.y - eye.y) / vy;
        const o = y * w + x;
        const iz = 1 / far;
        if (iz > page.near[o]) {
          page.near[o] = iz;
          page.face[o] = 2;
          page.tone[o] = 200;
          page.kind[o] = WATER;
          page.part[o] = 0;
        }
      }
    }
  }
  yield;
  return { page, lens };
}
/** Draws one `w` dots by `h`. Each `yield` is a good place to stop for now, and the picture is what it returns. */
export function* sketch(world: World, aim: Aim, w: number, h: number): Generator<void, Picture> {
  const { page, lens } = yield* plot(world, aim, w, h);
  yield;
  return yield* ink(page, lens);
}
/** Which of twelve ways a side faces, near enough: the six of an upright box, and six between. */
function faceOf(x: number, y: number, z: number): number {
  const a = Math.abs(x);
  const b = Math.abs(y);
  const c = Math.abs(z);
  if (b > 0.86) return y > 0 ? 2 : 3;
  if (a > 0.92) return x > 0 ? 0 : 1;
  if (c > 0.92) return z > 0 ? 4 : 5;
  if (b > 0.4) return y > 0 ? (a > c ? 6 : 7) : 8;
  return x > 0 === z > 0 ? 9 : 10;
}
const NORMAL: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0.5, 0.7, 0.5],
  [0.2, 0.7, 0.6],
  [0, -0.7, 0],
  [0.7, 0, 0.7],
  [0.7, 0, -0.7],
];

export type Lens = {
  aim: Aim;
  w: number;
  h: number;
  zoom: number;
  fx: number;
  fy: number;
  fz: number;
  rx: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
  light(x: number, y: number, z: number): number;
  lx: number;
  ly: number;
  lz: number;
};
const PAPER = [236, 217, 178] as const;
const INK = [52, 38, 34] as const;
const PENCIL = [96, 84, 80] as const;
const RED = [196, 38, 30] as const;

function* ink(page: Raster, L: Lens): Generator<void, Picture> {
  const { w, h, zoom, aim } = L;
  const { near, face, tone, kind, part } = page;
  const n = w * h;
  const line = new Float32Array(n);
  const dark = new Float32Array(n);
  const seed = aim.seed % 997;
  // ---- Where there are edges, and how strong each is
  const edge = (o: number, p: number, q: number) => {
    // `o` and its neighbour `p`, with `q` the one on the other side of `o`: how far it bends or breaks between them.
    const a = near[o];
    const b = near[p];
    const ka = kind[o];
    const kb = kind[p];
    if (ka === SKY && kb === SKY) return 0;
    if (ka === SKY || kb === SKY) return (ka || kb) === WATER ? 0.55 : 1;
    const za = 1 / a;
    const zb = 1 / b;
    const z = Math.min(za, zb);
    const gap = Math.abs(za - zb);
    const fade = z < 40 ? 1 : 40 / z;
    if (ka === WATER && kb === WATER) return 0;
    // One over the distance goes evenly across anything flat, so a break in it is an edge.
    const bend = near[q] > 0 ? Math.abs(b - 2 * a + near[q]) * z : 1;
    const step = bend > 0.012 && gap > 0.25 + z * 0.012;
    if (ka === LEAF && kb === LEAF) return step && gap > 1.1 ? 0.75 * Math.min(1, 0.45 + gap / 8) : 0;
    if (step) return Math.min(1, 0.62 + gap / 12) * (ka === LAND && kb === LAND ? Math.min(1, 0.35 + gap / 6) : 1);
    if (ka !== kb) return 0.55 * Math.sqrt(fade);
    if (face[o] !== face[p]) return (ka === LAND ? 0.42 : 0.62) * fade;
    if (ka === LAND) return Math.abs(tone[o] - tone[p]) > 26 ? 0.22 * fade : 0;
    const t = Math.abs(tone[o] - tone[p]);
    return t > 22 ? Math.min(0.5, 0.18 + t / 260) * fade : part[o] !== part[p] && z < 22 ? 0.12 : 0;
  };
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const o = y * w + x;
      const s = Math.max(edge(o, o + 1, o - 1), edge(o, o + w, o - w));
      if (s) line[o] = s;
    }
    if (y % 60 === 59) yield;
  }
  // ---- How dark each spot is, of itself and for the light on it
  const lit = NORMAL.map(([x, y, z]) => Math.max(0, x * L.lx + y * L.ly + z * L.lz));
  for (let y = 0; y < h; y++) {
    const v = (h / 2 - y - 0.5) / zoom;
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      const k = kind[o];
      if (k === SKY || k === WATER) continue;
      const u = (x + 0.5 - w / 2) / zoom;
      const z = 1 / near[o];
      const f = face[o];
      const [nx, ny, nz] = NORMAL[f];
      const X = aim.x + (L.fx + L.rx * u + L.ux * v) * z + nx * 0.12;
      const Y = aim.y + (L.fy + L.uy * v) * z + ny * 0.12;
      const Z = aim.z + (L.fz + L.rz * u + L.uz * v) * z + nz * 0.12;
      const sun = lit[f] > 0 ? L.light(X, Y, Z) : 0;
      const of = tone[o] / 255;
      const light = 0.42 + 0.3 * (ny * 0.5 + 0.5) + 0.75 * lit[f] * sun;
      // Ground is pale so that what stands on it shows, and far things are paler.
      const mist = Math.exp(-Math.max(0, z - 25) / 170);
      const own = k === LAND ? 0.72 + of * 0.28 : k === LEAF ? 0.2 + of * 0.75 : 0.12 + of * 0.95;
      dark[o] = Math.max(0, Math.min(1, (1.02 - own * light) * (0.35 + 0.65 * mist)));
    }
    if (y % 40 === 39) yield;
  }
  // ---- On to paper
  const out = new Uint8ClampedArray(n * 4);
  const at = (a: Float32Array, x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0;
    const u = x - i;
    const q = y - j;
    const o = j * w + i;
    return (a[o] * (1 - u) + a[o + 1] * u) * (1 - q) + (a[o + w] * (1 - u) + a[o + w + 1] * u) * q;
  };
  // The cross, laid on the ground as far as the eye goes, but never too flat or too small to see.
  const cX = aim.cross.x - aim.x;
  const cY = aim.cross.y - aim.y;
  const cZ = aim.cross.z - aim.z;
  const cf = cX * L.fx + cY * L.fy + cZ * L.fz;
  const crossX = w / 2 + ((cX * L.rx + cZ * L.rz) / cf) * zoom;
  const crossY = h / 2 - ((cX * L.ux + cY * L.uy + cZ * L.uz) / cf) * zoom;
  const big = Math.max(w * 0.036, Math.min(w * 0.07, (1.5 / cf) * zoom));
  const flat = 0.56;
  /** One stroke of a brush with red ink on it: fat where it was set down, thinner and drier where it was lifted. */
  const stroke = (x: number, y: number, ax: number, ay: number, bx: number, by: number, s: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const l = Math.sqrt(dx * dx + dy * dy);
    const t = ((x - ax) * dx + (y - ay) * dy) / l;
    const side = ((x - ax) * dy - (y - ay) * dx) / l + Math.sin((t / l) * 3 + s) * l * 0.02;
    const past = t < 0 ? -t : t > l ? t - l : 0;
    const u = Math.max(0, Math.min(1, t / l));
    const wide = w * 0.0098 * (1.12 - 0.42 * u + 0.16 * noise(u * 7 + s, s * 3));
    const d = Math.sqrt(past * past * 1.3 + side * side);
    if (d > wide + 1) return 0;
    const dry = u > 0.62 && noise(side * 0.9 + s * 7, u * 5) > 1.15 - (u - 0.62) * 1.9 ? 0.25 : 1;
    return Math.max(0, Math.min(1, wide - d + 0.5)) * dry;
  };
  const crossed = (x: number, y: number) =>
    Math.abs(x - crossX) > big * 1.4 || Math.abs(y - crossY) > big
      ? 0
      : Math.max(
          stroke(x, y, crossX - big, crossY - big * flat, crossX + big * 1.04, crossY + big * flat * 1.08, 1 + seed),
          stroke(
            x,
            y,
            crossX + big * 0.97,
            crossY - big * flat * 1.1,
            crossX - big * 1.02,
            crossY + big * flat,
            4 + seed,
          ),
        );
  // The paper: folded in four at some time, a corner gone, and somebody's cup stood on it, or it got wet.
  const foldX = w * (0.5 + 0.03 * hash(seed, 1));
  const foldY = h * (0.5 + 0.03 * hash(seed, 2));
  const cupX = w * (0.5 + 0.42 * hash(seed, 3));
  const cupY = h * (0.5 + 0.44 * hash(seed, 4));
  const cup = w * 0.075;
  const corner_ = Math.floor((hash(seed, 5) + 1) * 2) & 3;
  const tear = w * (0.05 + 0.025 * hash(seed, 6));
  const crease = (d: number, along: number) => {
    const a = Math.abs(d + noise(along / 30, seed) * 0.8);
    return a < 1 ? -11 - 7 * noise(along / 9, d) : a < 5 ? (5 - a) * (d > 0 ? 2.1 : -1.4) : 0;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      const i = o * 4;
      // Old paper: blotches, fibres and a stain round the edges.
      const blot = noise(x / 130 + seed, y / 130) * 0.6 + noise(x / 38, y / 38 + seed) * 0.28;
      const grain = hash(x + seed, y) * 0.5 + noise(x / 2.4, y / 9) * 0.5;
      const ex = Math.min(x, w - x) / w;
      const ey = Math.min(y, h - y) / h;
      const rim = Math.max(0, 1 - Math.min(ex, ey) * 9 + blot * 0.35);
      // Off the edge, which was torn, and round the corner that has gone.
      const fray = 5 + 3.4 * noise(x / 24 + seed, y / 24) + 1.7 * noise(x / 5, y / 5 + seed);
      const cornerX = corner_ & 1 ? w - x : x;
      const cornerY = corner_ & 2 ? h - y : y;
      const left = Math.min(Math.min(x, w - 1 - x), Math.min(y, h - 1 - y), (cornerX + cornerY - tear) * 0.7) - fray;
      if (left <= 0) continue;
      const fold = crease(x - foldX, y) + crease(y - foldY, x);
      const ring = Math.abs(Math.hypot(x - cupX, y - cupY) - cup - noise(x / 40, y / 40) * 3);
      const stain = ring < 3.2 ? (3.2 - ring) * 3.4 * Math.max(0, 0.6 + 0.7 * noise(x / 45 + 30, y / 45)) : 0;
      const edge_ = left < 2 ? 26 : 0;
      let R = PAPER[0] + blot * 7 + grain * 3.4 - rim * 30 + fold - stain * 0.7 - edge_;
      let G = PAPER[1] + blot * 9 + grain * 3.4 - rim * 38 + fold - stain * 1.2 - edge_;
      let B = PAPER[2] + blot * 12 + grain * 3.4 - rim * 44 + fold * 0.9 - stain * 1.9 - edge_;
      // The drawing stops short of the edge, raggedly, as drawings do.
      const inset = Math.min(ex * w, ey * h) - 16 - 13 * noise(x / 31 + 5, y / 31 + seed) - 5 * noise(x / 7, y / 7);
      const cover = Math.max(0, Math.min(1, inset / 14));
      if (cover > 0) {
        // Nobody draws a straight line without a ruler. The second time round, in pencil, it goes a little differently.
        const jx = noise(x / 46 + seed, y / 46) * 1.7 + noise(x / 11, y / 11 + seed) * 0.5;
        const jy = noise(x / 46, y / 46 + seed + 40) * 1.7 + noise(x / 11 + 90, y / 11) * 0.5;
        const kx = noise(x / 60 + 200, y / 60 + seed) * 3.4;
        const ky = noise(x / 60 + seed, y / 60 + 300) * 3.4;
        const press = 0.72 + 0.4 * noise(x / 24 + 70, y / 24 + seed);
        const pen = Math.min(
          1,
          Math.max(
            0,
            Math.max(at(line, x + jx, y + jy), 0.62 * at(line, x + jx + 0.8, y + jy + 0.8)) * 1.5 * press - 0.08,
          ),
        );
        const lead =
          at(line, x + kx, y + ky) *
          0.42 *
          Math.max(0, 0.55 + 0.6 * noise(x / 17, y / 17 + 60)) *
          (0.75 + 0.25 * grain);
        const d = at(dark, x + jx, y + jy);
        const k = kind[o];
        const f = face[o];
        const z = near[o] ? 1 / near[o] : 1e9;
        // Hatching, a set of strokes at a time as it gets darker, and turned with the side it is on.
        let hatch = 0;
        if (k === LEAF) {
          // Leaves are scribbled: rows of little loops, each a bit out of line with the next, and closer where it is
          // darker.
          const near_ = Math.max(0.55, Math.min(1.25, 16 / z));
          const size = 8.5 * near_;
          const row = Math.floor(y / size);
          const U = x / size + (row & 1 ? 0.5 : 0);
          const col = Math.floor(U);
          const a = hash(col, row);
          const b = hash(row + 9, col);
          const r = 0.36 + 0.12 * a;
          const dx = U - col - 0.5 - 0.22 * b;
          const dy = y / size - row - 0.55 - 0.2 * a;
          const m = Math.abs(Math.sqrt(dx * dx + dy * dy * 1.5) - r) * size;
          if (dy < 0.12 + 0.2 * b && a > 0.55 - d * 1.75) hatch = Math.max(0, 1.05 - m) * Math.min(0.8, 0.35 + d * 0.7);
          if (d > 0.55) {
            const V = (x * 0.62 + y * 0.78) / 5 + 0.4 * noise(x / 30, y / 30);
            const m2 = Math.abs(V - Math.floor(V) - 0.5) * 5;
            hatch = Math.max(hatch, Math.max(0, 1.05 - m2) * Math.min(1, (d - 0.55) * 4) * 0.6);
          }
          hatch *= Math.min(1, 0.45 + 40 / z);
        } else if (d > 0.3) {
          const turn = f === 2 ? 0.08 : f === 0 || f === 1 ? 1.12 : f === 3 ? 0.5 : 2.02;
          const gap = 5.2;
          for (let q = 0; q < 3; q++) {
            const from = 0.34 + q * 0.19;
            if (d < from) break;
            const a = turn + (q === 1 ? 0.7 : q === 2 ? -0.55 : 0);
            const c = Math.cos(a);
            const s = Math.sin(a);
            const U = (x * s - y * c) / gap + 0.35 * noise(x / 40 + q * 9, y / 40);
            const row = Math.floor(U);
            const along = (x * c + y * s) / 34 + hash(row, q) * 5;
            const m = Math.abs(U - row - 0.5) * gap;
            const len = noise(along, row * 3.7 + q) * 0.5 + 0.5;
            const wt = Math.min(1, (d - from) * 5 + 0.25);
            hatch = Math.max(
              hatch,
              Math.max(0, Math.min(1, 0.95 + 0.35 * wt - m)) *
                wt *
                (len > 0.17 ? 1 : 0.15) *
                (0.75 + 0.25 * noise(along * 3, row)),
            );
          }
          hatch *= 0.62 * Math.min(1, 0.45 + 40 / z);
        }
        if (k === WATER && z < 260) {
          const U = y / 7 + noise(x / 50, y / 20) * 0.7;
          const row = Math.floor(U);
          const m = Math.abs(U - row - 0.5) * 7;
          hatch = noise(x / 28 + hash(row, 7) * 9, row * 2.3) > 0.32 ? Math.max(0, 1 - m) * 0.5 : 0;
        }
        // A thin brown wash where it is dark, then lead, then ink.
        const wash = Math.max(0, d - 0.28) * 0.5 * (0.9 + 0.35 * noise(x / 21 + 11, y / 21));
        R *= 1 - wash * 0.55 * cover;
        G *= 1 - wash * 0.66 * cover;
        B *= 1 - wash * 0.78 * cover;
        const g = Math.min(1, lead + hatch * 0.55) * cover;
        const p = Math.min(1, pen) * cover * Math.max(0.42, Math.min(1, 1.14 - z / 190));
        const s = hatch * 0.35 * cover;
        R += (PENCIL[0] - R) * g;
        G += (PENCIL[1] - G) * g;
        B += (PENCIL[2] - B) * g;
        const a = Math.max(p, s);
        R += (INK[0] - R) * a;
        G += (INK[1] - G) * a;
        B += (INK[2] - B) * a;
      }
      const c = crossed(x, y);
      if (c) {
        const a = c * (0.88 + 0.1 * grain);
        R += (RED[0] - R) * a;
        G += (RED[1] - G) * a;
        B += (RED[2] - B) * a;
      }
      out[i] = R;
      out[i + 1] = G;
      out[i + 2] = B;
      out[i + 3] = Math.min(1, left) * 255;
    }
    if (y % 12 === 11) yield;
  }
  return { w, h, data: out };
}
