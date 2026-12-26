// Turns a map into one mesh, with how much sky and lamplight reaches each corner worked out once.
import { BEDROCK, CAP, TURF, groundAt, indexWorld, type Mechanism, type Box, type Water, type World } from './world.ts';
import { EARTH, markFinish } from './finish.ts';
import { POLE } from './look.ts';
import { C } from './look.ts';
import { cut, type Rect } from './kit.ts';
import { rgb, srgb } from '../kit/three/color.ts';
import { countryOf, groundColour, vistaOf, type Vista } from './land.ts';

/** World-space pivot and local axis of a moving decoration. */
export type Motion =
  | Mechanism
  | ({ x: number; y: number; z: number; yaw: number } & (
      | { kind: 'sails' | 'boat' | 'balloon' }
      | { kind: 'car'; lane: number }
      | { kind: 'freight'; l: number }
    ));
/**
 * How far down the sides of the sea bed are the colour of its top, in metres. Enough that a step of half a metre is all
 * sand: its foot in brown soil would draw the bed as a map draws hills.
 */
const SAND = 0.75;
/**
 * Ready for the graphics card. Light is red, green, blue from lamps (halved) and then daylight, 0 to 255. `bounce`, on
 * the map itself, is red, green, blue of sunlight off what is near (halved).
 */
export type Baked = {
  pos: Float32Array;
  nor: Int8Array;
  col: Uint16Array;
  light: Uint8Array;
  bounce?: Uint8Array;
  idx: Uint32Array;
};
export type Moving = Baked & { motion: Motion };
/**
 * Flat ground tops merged across equal-height plateaus, coloured per metre from `data` (sRGB RGBA, `w` by `d`) and lit
 * smoothly from `(w+1)` by `(d+1)` bilinear textures.
 */
export type GroundTex = {
  w: number;
  d: number;
  data: Uint8Array;
  lightData: Uint8Array;
  bounceData: Uint8Array;
  mesh: Baked;
};
/**
 * A map and the country round it. `detailNear` and `detailMid` hold small decorative boxes for distance culling during
 * play.
 */
export type Scene = Baked & {
  wheels: Moving[];
  vista: Vista;
  ground?: GroundTex;
  detailNear?: Baked;
  detailMid?: Baked;
};
export { rgb };

const r2 = Math.SQRT1_2;
/**
 * Two rings of four rays, turned half a step so none run parallel to a wall. Spread as a face takes in light, so each
 * counts the same.
 */
const NEAR: [number, number, number][] = [];
for (let i = 0; i < 8; i++) {
  const a = ((i + 0.5) * Math.PI) / 4;
  const radius = i % 2 ? 0.88 : 0.5;
  NEAR.push([Math.cos(a) * radius, Math.sin(a) * radius, Math.sqrt(1 - radius * radius)]);
}
const SKY: [number, number, number][] = [[0, 1, 0]];
for (let i = 0; i < 4; i++) {
  const a = (i * Math.PI) / 2 + 0.3;
  SKY.push([Math.cos(a) * r2, r2, Math.sin(a) * r2]);
}
for (let i = 0; i < 4; i++) {
  const a = (i * Math.PI) / 2 + 0.785;
  SKY.push([Math.cos(a) * 0.98, 0.199, Math.sin(a) * 0.98]);
}
const NX = [1, -1, 0, 0, 0, 0];
const NY = [0, 0, 1, -1, 0, 0];
const NZ = [0, 0, 0, 0, 1, -1];
const LAP = 0.0015;
const REACH = 1.5;
const FAR = 9;
const LAMP_FAR = 12;
const LAMP = [1, 0.72, 0.32];
/** How far the near rays look for something to throw sunlight back. */
const BOUNCE_FAR = 6;

/** Precomputed ray set per face (0..5) combining AO, bounce and sky rays in a single hemisphere pass. */
type FaceRay = {
  dx: number;
  dy: number;
  dz: number;
  ix: number;
  iy: number;
  iz: number;
  o: number;
  max: number;
  sky: boolean;
};
const FACE_RAYS: FaceRay[][] = [];
const FACE_SKY_COUNT: number[] = [];
for (let f = 0; f < 6; f++) {
  const list: FaceRay[] = [];
  let skyN = 0;
  for (let i = 0; i < NEAR.length; i++) {
    const [a, b, o] = NEAR[i];
    const dx = f < 2 ? NX[f] * o : a;
    const dy = f < 2 ? a : f < 4 ? NY[f] * o : b;
    const dz = f < 4 ? b : NZ[f] * o;
    const sky = f === 2 ? true : f === 3 ? i % 2 === 1 : dy > 0.12;
    if (sky) skyN++;
    list.push({
      dx,
      dy,
      dz,
      ix: dx ? 1 / dx : 0,
      iy: dy ? 1 / dy : 0,
      iz: dz ? 1 / dz : 0,
      o,
      max: sky ? FAR : BOUNCE_FAR,
      sky,
    });
  }
  FACE_RAYS.push(list);
  FACE_SKY_COUNT.push(skyN);
}

/** Compact 2-ray symmetric hemisphere set per face (0..5) for fast real-time play baking.
 * Horizontal faces use 2 opposite diagonal rays (42°/222°, symmetric against all 4 cardinal walls);
 * vertical faces use 2 symmetric upper sky rays (45°/135°) paired with O(1) analytic ground AO/bounce. */
const FAST_RAYS: FaceRay[][] = [];
const FAST_SKY_COUNT: number[] = [];
for (let f = 0; f < 6; f++) {
  const list: FaceRay[] = [];
  const rad = f === 3 ? 0.85 : 0.72;
  const o = Math.sqrt(1 - rad * rad);
  const horiz = f === 2 || f === 3;
  const angles = horiz ? [0.73, 0.73 + Math.PI] : [Math.PI / 4, (Math.PI * 3) / 4];
  let skyN = 0;
  for (let i = 0; i < 2; i++) {
    const ang = angles[i];
    let dx: number, dy: number, dz: number;
    if (horiz) {
      dx = Math.cos(ang) * rad;
      dy = NY[f] * o;
      dz = Math.sin(ang) * rad;
    } else if (f < 2) {
      dx = NX[f] * o;
      dy = Math.sin(ang) * rad;
      dz = Math.cos(ang) * rad;
    } else {
      dx = Math.cos(ang) * rad;
      dy = Math.sin(ang) * rad;
      dz = NZ[f] * o;
    }
    const sky = horiz ? true : dy > 0.12;
    if (sky) skyN++;
    list.push({ dx, dy, dz, ix: dx ? 1 / dx : 0, iy: dy ? 1 / dy : 0, iz: dz ? 1 / dz : 0, o, max: 5.0, sky });
  }
  FAST_RAYS.push(list);
  FAST_SKY_COUNT.push(skyN);
}

/** Compact, cache-local opaque box grid for fast raycasting and point-in-solid tests. */
type BakeGrid = {
  w: number;
  d: number;
  hw: number;
  hd: number;
  h: Float64Array;
  start: Int32Array;
  /**
   * Packed [x0, y0, z0, x1, y1, z1] per cell entry for sequential L1 cache traversal (Float64 to preserve exact
   * bounds).
   */
  cbox: Float64Array;
  cid: Int32Array;
  cellMaxY: Float32Array;
  cellMinY: Float32Array;
  /** Base integer floor height per cell and 32-bit 0.5 m Y-slice occupancy mask. */
  yBase: Int16Array;
  yMask: Uint32Array;
  /** Coarse 4 m block max height and exact open-sky threshold for 4-ray upward hemispheres. */
  bw4: number;
  bd4: number;
  block4Y: Float32Array;
  block4ReachY: Float32Array;
  /** Coarse 8 m block max height dilated by 1 block (for 8-ray non-textured mode). */
  bw: number;
  bd: number;
  blockReachY: Float32Array;
  worldMaxY: number;
  /** Pre-parsed linear RGB for every opaque box (3 floats per box). */
  boxCol: Float32Array;
};

const bakeGrids = new WeakMap<World, BakeGrid>();

export function gridOf(w: World): BakeGrid {
  let g = bakeGrids.get(w);
  if (g) return g;
  const { start: ws, ids: wi, b: wb, see } = w.grid;
  const W = w.w;
  const D = w.d;
  const cells = W * D;
  const start = new Int32Array(cells + 1);
  const cellMaxY = new Float32Array(cells).fill(-1e9);
  const cellMinY = new Float32Array(cells).fill(1e9);
  const yBase = new Int16Array(cells);
  const yMask = new Uint32Array(cells);
  let worldMaxY = -1e9;
  const h = w.terrain.h;
  for (let c = 0; c < cells; c++) {
    const hc = h[c];
    if (hc > worldMaxY) worldMaxY = hc;
    yBase[c] = Math.floor(hc);
    let cnt = 0;
    for (let j = ws[c], e = ws[c + 1]; j < e; j++) {
      if (!see[wi[j]]) cnt++;
    }
    start[c + 1] = start[c] + cnt;
  }
  const total = start[cells];
  const cbox = new Float64Array(total * 6);
  const cid = new Int32Array(total);
  const bw4 = (W + 3) >> 2;
  const bd4 = (D + 3) >> 2;
  const block4Y = new Float32Array(bw4 * bd4).fill(-1e9);
  const bw = (W + 7) >> 3;
  const bd = (D + 7) >> 3;
  const blockY = new Float32Array(bw * bd).fill(-1e9);
  for (let k = 0; k < D; k++) {
    const bk4 = (k >> 2) * bw4;
    const bk = (k >> 3) * bw;
    const row = k * W;
    for (let i = 0; i < W; i++) {
      const c = row + i;
      const base = yBase[c];
      let dst = start[c];
      let mx = -1e9;
      let mn = 1e9;
      let mask = 0;
      for (let j = ws[c], e = ws[c + 1]; j < e; j++) {
        const id = wi[j];
        if (see[id]) continue;
        const o = id * 6;
        const d6 = dst * 6;
        const y0 = wb[o + 1];
        const y1 = wb[o + 4];
        cbox[d6] = wb[o];
        cbox[d6 + 1] = y0;
        cbox[d6 + 2] = wb[o + 2];
        cbox[d6 + 3] = wb[o + 3];
        cbox[d6 + 4] = y1;
        cbox[d6 + 5] = wb[o + 5];
        cid[dst++] = id;
        if (y1 > mx) mx = y1;
        if (y0 < mn) mn = y0;
        let b0 = Math.floor((y0 - base) * 2);
        let b1 = Math.floor((y1 - base) * 2);
        if (b0 < 0) b0 = 0;
        else if (b0 > 31) b0 = 31;
        if (b1 < 0) b1 = 0;
        else if (b1 > 31) b1 = 31;
        mask |= (0xffffffff >>> (31 - (b1 - b0))) << b0;
      }
      cellMaxY[c] = mx;
      cellMinY[c] = mn;
      yMask[c] = mask >>> 0;
      if (mx > worldMaxY) worldMaxY = mx;
      const top = h[c] > mx ? h[c] : mx;
      const bi4 = bk4 + (i >> 2);
      if (top > block4Y[bi4]) block4Y[bi4] = top;
      const bi = bk + (i >> 3);
      if (top > blockY[bi]) blockY[bi] = top;
    }
  }
  // Exact open-sky bound for FAST_RAYS f === 2 (rad=0.72, max=5.0 -> horiz reach 3.60 m < 4 m, so only 1-ring of 4 m
  // blocks can ever be reached).
  const block4ReachY = new Float32Array(bw4 * bd4);
  for (let bk = 0; bk < bd4; bk++) {
    for (let bi = 0; bi < bw4; bi++) {
      let mx = -1e9;
      const k0 = bk > 0 ? bk - 1 : 0;
      const k1 = bk + 1 < bd4 ? bk + 1 : bd4 - 1;
      const i0 = bi > 0 ? bi - 1 : 0;
      const i1 = bi + 1 < bw4 ? bi + 1 : bw4 - 1;
      for (let k = k0; k <= k1; k++) {
        const row = k * bw4;
        for (let i = i0; i <= i1; i++) {
          const v = block4Y[row + i];
          if (v > mx) mx = v;
        }
      }
      block4ReachY[bk * bw4 + bi] = mx;
    }
  }
  // Dilate 8 m blockY by 1 block (covers >= 8 m in every horizontal direction, used by 8-ray non-textured mode).
  const blockReachY = new Float32Array(bw * bd);
  for (let bk = 0; bk < bd; bk++) {
    for (let bi = 0; bi < bw; bi++) {
      let mx = -1e9;
      const k0 = bk > 0 ? bk - 1 : 0;
      const k1 = bk + 1 < bd ? bk + 1 : bd - 1;
      const i0 = bi > 0 ? bi - 1 : 0;
      const i1 = bi + 1 < bw ? bi + 1 : bw - 1;
      for (let k = k0; k <= k1; k++) {
        for (let i = i0; i <= i1; i++) {
          const v = blockY[k * bw + i];
          if (v > mx) mx = v;
        }
      }
      blockReachY[bk * bw + bi] = mx;
    }
  }
  const boxes = w.boxes;
  const boxCol = new Float32Array(boxes.length * 3);
  for (let i = 0; i < boxes.length; i++) {
    if (see[i]) continue;
    const c = rgb(boxes[i].c);
    boxCol[i * 3] = c[0];
    boxCol[i * 3 + 1] = c[1];
    boxCol[i * 3 + 2] = c[2];
  }
  g = {
    w: W,
    d: D,
    hw: W / 2,
    hd: D / 2,
    h,
    start,
    cbox,
    cid,
    cellMaxY,
    cellMinY,
    yBase,
    yMask,
    bw4,
    bd4,
    block4Y,
    block4ReachY,
    bw,
    bd,
    blockReachY,
    worldMaxY,
    boxCol,
  };
  bakeGrids.set(w, g);
  return g;
}

// Module-level output registers for zero-allocation castBake() and buriedRect().
let hitDist = 0;
let hitBox = -2;
let hitAxis = -1;
let hitSign = 0;
let fillX0 = 0;
let fillY0 = 0;
let fillZ0 = 0;
let fillX1 = 0;
let fillY1 = 0;
let fillZ1 = 0;

/** Zero-allocation raycast against opaque boxes and terrain for non-axis-aligned rays (dx, dy, dz all non-zero). */
function castBake3D(
  g: BakeGrid,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
  max: number,
): boolean {
  if (oy >= g.worldMaxY && dy >= 0) return false;
  const W = g.w;
  const D = g.d;
  const hw = g.hw;
  const hd = g.hd;
  const h = g.h;
  const start = g.start;
  const cbox = g.cbox;
  const cid = g.cid;
  const cMax = g.cellMaxY;
  const cMin = g.cellMinY;
  const yBase = g.yBase;
  const yMask = g.yMask;
  let best = max;
  let axis = -1;
  let sign = 0;
  let box = -2;
  let t = 0;
  let end = max;
  let face = -1;
  {
    const a = (-hw - ox) * ix;
    const e = (hw - ox) * ix;
    const lo = a < e ? a : e;
    const hi = a < e ? e : a;
    if (lo > t) {
      t = lo;
      face = 0;
    }
    if (hi < end) end = hi;
  }
  {
    const a = (-hd - oz) * iz;
    const e = (hd - oz) * iz;
    const lo = a < e ? a : e;
    const hi = a < e ? e : a;
    if (lo > t) {
      t = lo;
      face = 2;
    }
    if (hi < end) end = hi;
  }
  const inside = t < end;
  if (dy < 0 && oy >= 0) {
    const gr = -oy * iy;
    if (gr < best && (!inside || gr < t || gr > end)) {
      best = gr;
      axis = 1;
      sign = 1;
      box = -1;
    }
  }
  if (inside) {
    let i = Math.floor(ox + dx * t + hw);
    if (i < 0) i = 0;
    else if (i >= W) i = W - 1;
    let k = Math.floor(oz + dz * t + hd);
    if (k < 0) k = 0;
    else if (k >= D) k = D - 1;
    const si = dx > 0 ? 1 : -1;
    const sk = dz > 0 ? 1 : -1;
    const sxSign = -si;
    const sySign = dy > 0 ? -1 : 1;
    const szSign = -sk;
    const oxLo = dx > 0 ? 0 : 3;
    const oxHi = 3 - oxLo;
    const oyLo = dy > 0 ? 1 : 4;
    const oyHi = 5 - oyLo;
    const ozLo = dz > 0 ? 2 : 5;
    const ozHi = 7 - ozLo;
    const aix = dx > 0 ? ix : -ix;
    const aiz = dz > 0 ? iz : -iz;
    let tx = (i + (dx > 0 ? 1 : 0) - hw - ox) * ix;
    let tz = (k + (dz > 0 ? 1 : 0) - hd - oz) * iz;
    const wMax = g.worldMaxY;
    const dyPos = dy > 0;
    const block4Y = g.block4Y;
    const bw4 = g.bw4;
    while (t < best) {
      const out = tx < tz ? (tx < end ? tx : end) : tz < end ? tz : end;
      const y0 = oy + dy * t;
      if (dyPos) {
        if (y0 >= wMax) break;
        if (y0 >= block4Y[(k >> 2) * bw4 + (i >> 2)]) {
          if (best <= out || out >= end) break;
          t = out;
          if (tx <= tz) {
            i += si;
            tx += aix;
            face = 0;
          } else {
            k += sk;
            tz += aiz;
            face = 2;
          }
          if (i < 0 || k < 0 || i >= W || k >= D) break;
          continue;
        }
      }
      const c = k * W + i;
      const top = h[c];
      if (y0 < top) {
        best = t;
        axis = face < 0 ? 1 : face;
        sign = axis === 1 ? 1 : axis === 0 ? sxSign : szSign;
        box = -1;
        break;
      }
      if (!dyPos) {
        const gr = (top - oy) * iy;
        if (gr <= out && gr < best) {
          best = gr;
          axis = 1;
          sign = 1;
          box = -1;
        }
      }
      const y1 = oy + dy * (out < best ? out : best);
      const yLo = dyPos ? y0 : y1;
      const yHi = dyPos ? y1 : y0;
      if (yLo < cMax[c] && yHi > cMin[c]) {
        const j0 = start[c];
        const j1 = start[c + 1];
        let check = true;
        if (j1 - j0 > 3) {
          const base = yBase[c];
          let b0 = Math.floor((yLo - base) * 2);
          let b1 = Math.floor((yHi - base) * 2);
          if (b0 < 0) b0 = 0;
          else if (b0 > 31) b0 = 31;
          if (b1 < 0) b1 = 0;
          else if (b1 > 31) b1 = 31;
          check = (yMask[c] & ((0xffffffff >>> (31 - (b1 - b0))) << b0)) !== 0;
        }
        if (check) {
          for (let j = j0; j < j1; j++) {
            const o = j * 6;
            if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
            let n = (cbox[o + oxLo] - ox) * ix;
            let f = (cbox[o + oxHi] - ox) * ix;
            if (f <= 0 || n >= best) continue;
            let a = 0;
            const n1 = (cbox[o + oyLo] - oy) * iy;
            const f1 = (cbox[o + oyHi] - oy) * iy;
            if (n1 > n) {
              n = n1;
              a = 1;
            }
            if (f1 < f) f = f1;
            if (n >= f || f <= 0 || n >= best) continue;
            const n2 = (cbox[o + ozLo] - oz) * iz;
            const f2 = (cbox[o + ozHi] - oz) * iz;
            if (n2 > n) {
              n = n2;
              a = 2;
            }
            if (f2 < f) f = f2;
            if (n >= f || f <= 0) continue;
            if (n < 0) n = 0;
            if (n < best) {
              best = n;
              axis = a;
              sign = a === 0 ? sxSign : a === 1 ? sySign : szSign;
              box = cid[j];
            }
          }
        }
      }
      if (best <= out || out >= end) break;
      t = out;
      if (tx <= tz) {
        i += si;
        tx += aix;
        face = 0;
      } else {
        k += sk;
        tz += aiz;
        face = 2;
      }
      if (i < 0 || k < 0 || i >= W || k >= D) break;
    }
  }
  if (box === -2) return false;
  hitDist = best;
  hitBox = box;
  hitAxis = axis;
  hitSign = sign;
  return true;
}

/**
 * Zero-allocation raycast against opaque boxes and terrain. Returns true on hit and fills
 * hitDist/hitBox/hitAxis/hitSign.
 */
function castBake(
  g: BakeGrid,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
  max: number,
): boolean {
  if (dx && dy && dz) return castBake3D(g, ox, oy, oz, dx, dy, dz, ix, iy, iz, max);
  if (oy >= g.worldMaxY && dy >= 0) return false;
  const W = g.w;
  const D = g.d;
  const hw = g.hw;
  const hd = g.hd;
  const h = g.h;
  const start = g.start;
  const cbox = g.cbox;
  const cid = g.cid;
  const cMax = g.cellMaxY;
  const cMin = g.cellMinY;
  let best = max;
  let axis = -1;
  let sign = 0;
  let box = -2;
  let t = 0;
  let end = max;
  let face = -1;
  if (dx) {
    let a = (-hw - ox) * ix;
    let e = (hw - ox) * ix;
    if (a > e) {
      const tmp = a;
      a = e;
      e = tmp;
    }
    if (a > t) {
      t = a;
      face = 0;
    }
    if (e < end) end = e;
  } else if (ox < -hw || ox > hw) end = -1;
  if (dz) {
    let a = (-hd - oz) * iz;
    let e = (hd - oz) * iz;
    if (a > e) {
      const tmp = a;
      a = e;
      e = tmp;
    }
    if (a > t) {
      t = a;
      face = 2;
    }
    if (e < end) end = e;
  } else if (oz < -hd || oz > hd) end = -1;
  const inside = t < end;
  if (dy < 0 && oy >= 0) {
    const gr = -oy * iy;
    if (gr < best && (!inside || gr < t || gr > end)) {
      best = gr;
      axis = 1;
      sign = 1;
      box = -1;
    }
  }
  if (inside) {
    let i = Math.floor(ox + dx * t + hw);
    if (i < 0) i = 0;
    else if (i >= W) i = W - 1;
    let k = Math.floor(oz + dz * t + hd);
    if (k < 0) k = 0;
    else if (k >= D) k = D - 1;
    const si = dx > 0 ? 1 : -1;
    const sk = dz > 0 ? 1 : -1;
    const aix = dx ? Math.abs(ix) : Infinity;
    const aiz = dz ? Math.abs(iz) : Infinity;
    let tx = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * ix : Infinity;
    let tz = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * iz : Infinity;
    const wMax = g.worldMaxY;
    while (t < best) {
      const out = tx < tz ? (tx < end ? tx : end) : tz < end ? tz : end;
      const y0 = oy + dy * t;
      if (dy >= 0 && y0 >= wMax) break;
      const c = k * W + i;
      const top = h[c];
      if (y0 < top) {
        best = t;
        axis = face < 0 ? 1 : face;
        sign = axis === 1 ? 1 : axis === 0 ? -si : -sk;
        box = -1;
        break;
      }
      if (dy < 0) {
        const gr = (top - oy) * iy;
        if (gr <= out && gr < best) {
          best = gr;
          axis = 1;
          sign = 1;
          box = -1;
        }
      }
      const y1 = oy + dy * (out < best ? out : best);
      const yLo = y0 < y1 ? y0 : y1;
      const yHi = y0 > y1 ? y0 : y1;
      if (yLo < cMax[c] && yHi > cMin[c]) {
        for (let j = start[c], e = start[c + 1]; j < e; j++) {
          const o = j * 6;
          if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
          let n = -Infinity;
          let f = Infinity;
          let a = 1;
          if (dx) {
            const p = (cbox[o] - ox) * ix;
            const q = (cbox[o + 3] - ox) * ix;
            if (p < q) {
              n = p;
              f = q;
            } else {
              n = q;
              f = p;
            }
            a = 0;
          } else if (ox < cbox[o] || ox >= cbox[o + 3]) continue;
          if (dy) {
            const p = (cbox[o + 1] - oy) * iy;
            const q = (cbox[o + 4] - oy) * iy;
            const m = p < q ? p : q;
            const hi = p < q ? q : p;
            if (m > n) {
              n = m;
              a = 1;
            }
            if (hi < f) f = hi;
          } else if (oy < cbox[o + 1] || oy >= cbox[o + 4]) continue;
          if (dz) {
            const p = (cbox[o + 2] - oz) * iz;
            const q = (cbox[o + 5] - oz) * iz;
            const m = p < q ? p : q;
            const hi = p < q ? q : p;
            if (m > n) {
              n = m;
              a = 2;
            }
            if (hi < f) f = hi;
          } else if (oz < cbox[o + 2] || oz >= cbox[o + 5]) continue;
          if (n >= f || f <= 0) continue;
          if (n < 0) n = 0;
          if (n < best) {
            best = n;
            axis = a;
            sign = (a === 0 ? dx : a === 1 ? dy : dz) > 0 ? -1 : 1;
            box = cid[j];
          }
        }
      }
      if (best <= out || out >= end) break;
      t = out;
      if (tx <= tz) {
        i += si;
        tx += aix;
        face = 0;
      } else {
        k += sk;
        tz += aiz;
        face = 2;
      }
      if (i < 0 || k < 0 || i >= W || k >= D) break;
    }
  }
  if (box === -2) return false;
  hitDist = best;
  hitBox = box;
  hitAxis = axis;
  hitSign = sign;
  return true;
}

/** Fast boolean occlusion raycast for non-axis-aligned rays (dx, dy, dz all non-zero). */
function castAny3D(
  g: BakeGrid,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
  max: number,
): boolean {
  if (oy >= g.worldMaxY && dy >= 0) return false;
  const W = g.w;
  const D = g.d;
  const hw = g.hw;
  const hd = g.hd;
  const h = g.h;
  const start = g.start;
  const cbox = g.cbox;
  const cMax = g.cellMaxY;
  const cMin = g.cellMinY;
  const yBase = g.yBase;
  const yMask = g.yMask;
  const block4Y = g.block4Y;
  const bw4 = g.bw4;
  let t = 0;
  let end = max;
  {
    const a = (-hw - ox) * ix;
    const e = (hw - ox) * ix;
    const lo = a < e ? a : e;
    const hi = a < e ? e : a;
    if (lo > t) t = lo;
    if (hi < end) end = hi;
  }
  {
    const a = (-hd - oz) * iz;
    const e = (hd - oz) * iz;
    const lo = a < e ? a : e;
    const hi = a < e ? e : a;
    if (lo > t) t = lo;
    if (hi < end) end = hi;
  }
  const inside = t < end;
  if (dy < 0 && oy >= 0) {
    const gr = -oy * iy;
    if (gr < max && (!inside || gr < t || gr > end)) return true;
  }
  if (!inside) return false;
  let i = Math.floor(ox + dx * t + hw);
  if (i < 0) i = 0;
  else if (i >= W) i = W - 1;
  let k = Math.floor(oz + dz * t + hd);
  if (k < 0) k = 0;
  else if (k >= D) k = D - 1;
  const si = dx > 0 ? 1 : -1;
  const sk = dz > 0 ? 1 : -1;
  const oxLo = dx > 0 ? 0 : 3;
  const oxHi = 3 - oxLo;
  const oyLo = dy > 0 ? 1 : 4;
  const oyHi = 5 - oyLo;
  const ozLo = dz > 0 ? 2 : 5;
  const ozHi = 7 - ozLo;
  const aix = dx > 0 ? ix : -ix;
  const aiz = dz > 0 ? iz : -iz;
  let tx = (i + (dx > 0 ? 1 : 0) - hw - ox) * ix;
  let tz = (k + (dz > 0 ? 1 : 0) - hd - oz) * iz;
  const wMax = g.worldMaxY;
  const dyPos = dy > 0;
  while (t < end) {
    const out = tx < tz ? (tx < end ? tx : end) : tz < end ? tz : end;
    const y0 = oy + dy * t;
    if (dyPos) {
      if (y0 >= wMax) return false;
      if (y0 >= block4Y[(k >> 2) * bw4 + (i >> 2)]) {
        if (out >= end) break;
        t = out;
        if (tx <= tz) {
          i += si;
          tx += aix;
        } else {
          k += sk;
          tz += aiz;
        }
        if (i < 0 || k < 0 || i >= W || k >= D) break;
        continue;
      }
    }
    const c = k * W + i;
    const top = h[c];
    if (y0 < top) return true;
    const y1 = oy + dy * out;
    if (!dyPos && y1 <= top) return true;
    const yLo = dyPos ? y0 : y1;
    const yHi = dyPos ? y1 : y0;
    if (yLo < cMax[c] && yHi > cMin[c]) {
      const base = yBase[c];
      let b0 = Math.floor((yLo - base) * 2);
      let b1 = Math.floor((yHi - base) * 2);
      if (b0 < 0) b0 = 0;
      else if (b0 > 31) b0 = 31;
      if (b1 < 0) b1 = 0;
      else if (b1 > 31) b1 = 31;
      if (yMask[c] & ((0xffffffff >>> (31 - (b1 - b0))) << b0)) {
        for (let j = start[c], e = start[c + 1]; j < e; j++) {
          const o = j * 6;
          if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
          let n = (cbox[o + oxLo] - ox) * ix;
          let f = (cbox[o + oxHi] - ox) * ix;
          if (f <= 0 || n >= max) continue;
          const n1 = (cbox[o + oyLo] - oy) * iy;
          const f1 = (cbox[o + oyHi] - oy) * iy;
          if (n1 > n) n = n1;
          if (f1 < f) f = f1;
          if (n >= f || f <= 0 || n >= max) continue;
          const n2 = (cbox[o + ozLo] - oz) * iz;
          const f2 = (cbox[o + ozHi] - oz) * iz;
          if (n2 > n) n = n2;
          if (f2 < f) f = f2;
          if (n < f && f > 0 && n < max) return true;
        }
      }
    }
    if (out >= end) break;
    t = out;
    if (tx <= tz) {
      i += si;
      tx += aix;
    } else {
      k += sk;
      tz += aiz;
    }
    if (i < 0 || k < 0 || i >= W || k >= D) break;
  }
  return false;
}

/** Fast boolean occlusion raycast: returns true on the very first opaque hit within `max`. */
function castAny(
  g: BakeGrid,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
  max: number,
): boolean {
  if (dx && dy && dz) return castAny3D(g, ox, oy, oz, dx, dy, dz, ix, iy, iz, max);
  if (oy >= g.worldMaxY && dy >= 0) return false;
  const W = g.w;
  const D = g.d;
  const hw = g.hw;
  const hd = g.hd;
  const h = g.h;
  const start = g.start;
  const cbox = g.cbox;
  const cMax = g.cellMaxY;
  const cMin = g.cellMinY;
  let t = 0;
  let end = max;
  if (dx) {
    let a = (-hw - ox) * ix;
    let e = (hw - ox) * ix;
    if (a > e) {
      const tmp = a;
      a = e;
      e = tmp;
    }
    if (a > t) t = a;
    if (e < end) end = e;
  } else if (ox < -hw || ox > hw) end = -1;
  if (dz) {
    let a = (-hd - oz) * iz;
    let e = (hd - oz) * iz;
    if (a > e) {
      const tmp = a;
      a = e;
      e = tmp;
    }
    if (a > t) t = a;
    if (e < end) end = e;
  } else if (oz < -hd || oz > hd) end = -1;
  const inside = t < end;
  if (dy < 0 && oy >= 0) {
    const gr = -oy * iy;
    if (gr < max && (!inside || gr < t || gr > end)) return true;
  }
  if (!inside) return false;
  let i = Math.floor(ox + dx * t + hw);
  if (i < 0) i = 0;
  else if (i >= W) i = W - 1;
  let k = Math.floor(oz + dz * t + hd);
  if (k < 0) k = 0;
  else if (k >= D) k = D - 1;
  const si = dx > 0 ? 1 : -1;
  const sk = dz > 0 ? 1 : -1;
  const aix = dx ? Math.abs(ix) : Infinity;
  const aiz = dz ? Math.abs(iz) : Infinity;
  let tx = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * ix : Infinity;
  let tz = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * iz : Infinity;
  const wMax = g.worldMaxY;
  while (t < end) {
    const out = tx < tz ? (tx < end ? tx : end) : tz < end ? tz : end;
    const y0 = oy + dy * t;
    if (dy >= 0 && y0 >= wMax) return false;
    const c = k * W + i;
    const top = h[c];
    if (y0 < top) return true;
    const y1 = oy + dy * out;
    if (dy < 0 && y1 <= top) return true;
    const yLo = y0 < y1 ? y0 : y1;
    const yHi = y0 > y1 ? y0 : y1;
    if (yLo < cMax[c] && yHi > cMin[c]) {
      const base = g.yBase[c];
      let b0 = Math.floor((yLo - base) * 2);
      let b1 = Math.floor((yHi - base) * 2);
      if (b0 < 0) b0 = 0;
      else if (b0 > 31) b0 = 31;
      if (b1 < 0) b1 = 0;
      else if (b1 > 31) b1 = 31;
      if (g.yMask[c] & ((0xffffffff >>> (31 - (b1 - b0))) << b0)) {
        for (let j = start[c], e = start[c + 1]; j < e; j++) {
          const o = j * 6;
          if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
          let n = -Infinity;
          let f = Infinity;
          if (dx) {
            const p = (cbox[o] - ox) * ix;
            const q = (cbox[o + 3] - ox) * ix;
            if (p < q) {
              n = p;
              f = q;
            } else {
              n = q;
              f = p;
            }
          } else if (ox < cbox[o] || ox >= cbox[o + 3]) continue;
          if (dy) {
            const p = (cbox[o + 1] - oy) * iy;
            const q = (cbox[o + 4] - oy) * iy;
            const m = p < q ? p : q;
            const hi = p < q ? q : p;
            if (m > n) n = m;
            if (hi < f) f = hi;
          } else if (oy < cbox[o + 1] || oy >= cbox[o + 4]) continue;
          if (dz) {
            const p = (cbox[o + 2] - oz) * iz;
            const q = (cbox[o + 5] - oz) * iz;
            const m = p < q ? p : q;
            const hi = p < q ? q : p;
            if (m > n) n = m;
            if (hi < f) f = hi;
          } else if (oz < cbox[o + 2] || oz >= cbox[o + 5]) continue;
          if (n < f && f > 0 && n < max) return true;
        }
      }
    }
    if (out >= end) break;
    t = out;
    if (tx <= tz) {
      i += si;
      tx += aix;
    } else {
      k += sk;
      tz += aiz;
    }
    if (i < 0 || k < 0 || i >= W || k >= D) break;
  }
  return false;
}

/** Daylight 0 to 1 at a point facing `f` (or any way, with -1). */
function daylight(g: BakeGrid, x: number, y: number, z: number, f: number) {
  let sum = 0;
  let of = 0;
  for (let i = 0; i < SKY.length; i++) {
    const [dx, dy, dz] = SKY[i];
    const up = f === 3 ? -0.25 : dy;
    const dot = f < 0 ? 1 : NX[f] * dx + NY[f] * up + NZ[f] * dz;
    if (dot < 0.12 || (f === 3 && dy > 0.5)) continue;
    const invL = f === 3 ? 1 / Math.hypot(dx, up, dz) : 1;
    const rdx = dx * invL;
    const rdy = up * invL;
    const rdz = dz * invL;
    const hit = castBake(g, x, y, z, rdx, rdy, rdz, rdx ? 1 / rdx : 0, rdy ? 1 / rdy : 0, rdz ? 1 / rdz : 0, FAR);
    of++;
    sum += hit ? (hitDist / FAR) * (hitBox < 0 && f === 3 ? 1 : 0.55) : 1;
  }
  const s = of ? sum / of : 0;
  return 0.26 + 0.74 * Math.pow(s, 0.65);
}

const LAMP_CELL = 6;
type LampGrid = { nx: number; nz: number; start: Int32Array; data: Float32Array };
const lampGrids = new WeakMap<World, LampGrid>();
function lampGridOf(w: World): LampGrid {
  let lg = lampGrids.get(w);
  if (lg) return lg;
  const nx = Math.ceil(w.w / LAMP_CELL);
  const nz = Math.ceil(w.d / LAMP_CELL);
  const cells = nx * nz;
  const start = new Int32Array(cells + 1);
  const hw = w.w / 2;
  const hd = w.d / 2;
  const r2 = LAMP_FAR * LAMP_FAR;
  const lamps = w.lamps;
  for (let idx = 0; idx < lamps.length; idx++) {
    const l = lamps[idx];
    const lx = l.x + hw;
    const lz = l.z + hd;
    const i0 = Math.max(0, Math.floor((lx - LAMP_FAR) / LAMP_CELL));
    const i1 = Math.min(nx - 1, Math.floor((lx + LAMP_FAR) / LAMP_CELL));
    const k0 = Math.max(0, Math.floor((lz - LAMP_FAR) / LAMP_CELL));
    const k1 = Math.min(nz - 1, Math.floor((lz + LAMP_FAR) / LAMP_CELL));
    for (let k = k0; k <= k1; k++) {
      const cz0 = k * LAMP_CELL;
      const cz1 = cz0 + LAMP_CELL;
      const dz = lz < cz0 ? cz0 - lz : lz > cz1 ? lz - cz1 : 0;
      const dz2 = dz * dz;
      for (let i = i0; i <= i1; i++) {
        const cx0 = i * LAMP_CELL;
        const cx1 = cx0 + LAMP_CELL;
        const dx = lx < cx0 ? cx0 - lx : lx > cx1 ? lx - cx1 : 0;
        if (dx * dx + dz2 <= r2) start[k * nx + i + 1]++;
      }
    }
  }
  for (let c = 0; c < cells; c++) start[c + 1] += start[c];
  const data = new Float32Array(start[cells] * 4);
  const cursor = start.slice(0, cells);
  for (let idx = 0; idx < lamps.length; idx++) {
    const l = lamps[idx];
    const lx = l.x + hw;
    const lz = l.z + hd;
    const i0 = Math.max(0, Math.floor((lx - LAMP_FAR) / LAMP_CELL));
    const i1 = Math.min(nx - 1, Math.floor((lx + LAMP_FAR) / LAMP_CELL));
    const k0 = Math.max(0, Math.floor((lz - LAMP_FAR) / LAMP_CELL));
    const k1 = Math.min(nz - 1, Math.floor((lz + LAMP_FAR) / LAMP_CELL));
    for (let k = k0; k <= k1; k++) {
      const cz0 = k * LAMP_CELL;
      const cz1 = cz0 + LAMP_CELL;
      const dz = lz < cz0 ? cz0 - lz : lz > cz1 ? lz - cz1 : 0;
      const dz2 = dz * dz;
      for (let i = i0; i <= i1; i++) {
        const cx0 = i * LAMP_CELL;
        const cx1 = cx0 + LAMP_CELL;
        const dx = lx < cx0 ? cx0 - lx : lx > cx1 ? lx - cx1 : 0;
        if (dx * dx + dz2 <= r2) {
          const o = cursor[k * nx + i]++ * 4;
          data[o] = l.x;
          data[o + 1] = l.y;
          data[o + 2] = l.z;
          data[o + 3] = l.i;
        }
      }
    }
  }
  lg = { nx, nz, start, data };
  lampGrids.set(w, lg);
  return lg;
}

const lit: [number, number, number] = [0, 0, 0];
function lamplight(lg: LampGrid, g: BakeGrid, x: number, y: number, z: number, f: number) {
  lit[0] = lit[1] = lit[2] = 0;
  let ci = Math.floor((x + g.hw) / LAMP_CELL);
  let ck = Math.floor((z + g.hd) / LAMP_CELL);
  if (ci < 0) ci = 0;
  else if (ci >= lg.nx) ci = lg.nx - 1;
  if (ck < 0) ck = 0;
  else if (ck >= lg.nz) ck = lg.nz - 1;
  const cell = ck * lg.nx + ci;
  const s = lg.start[cell];
  const e = lg.start[cell + 1];
  if (s === e) return lit;
  const data = lg.data;
  const nx = f < 0 ? 0 : NX[f];
  const ny = f < 0 ? 0 : NY[f];
  const nz = f < 0 ? 0 : NZ[f];
  const maxD2 = LAMP_FAR * LAMP_FAR;
  const invMaxD2 = 1 / maxD2;
  for (let i = s; i < e; i++) {
    const o = i * 4;
    const dx = data[o] - x;
    const dy = data[o + 1] - y;
    const dz = data[o + 2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxD2) continue;
    const d = Math.sqrt(d2) || 1e-3;
    const invD = 1 / d;
    const cos = f < 0 ? 0.6 : (nx * dx + ny * dy + nz * dz) * invD;
    if (cos <= -0.1) continue;
    const u = 1 - d2 * invMaxD2;
    const dm = d > 0.6 ? d : 0.6;
    const e0 = ((data[o + 3] * (0.95 / Math.PI)) / (dm * Math.sqrt(dm))) * u * u * ((cos > 0 ? cos : 0) * 0.75 + 0.25);
    if (e0 < 0.012) continue;
    const rdx = dx * invD;
    const rdy = dy * invD;
    const rdz = dz * invD;
    if (castAny(g, x, y, z, rdx, rdy, rdz, rdx ? 1 / rdx : 0, rdy ? 1 / rdy : 0, rdz ? 1 / rdz : 0, d - 0.05)) continue;
    const ev = e0 < 0.95 ? e0 : 0.95;
    lit[0] += ev * LAMP[0];
    lit[1] += ev * LAMP[1];
    lit[2] += ev * LAMP[2];
  }
  return lit;
}
/** The height of the deep water, if there is any. */
export const seaLevel = (w: World) => w.water.find(q => q.deep)?.y;
/** Whether a strip is part of the sea: the streams that run out into it are, once they are down at its level. */
export const isSea = (level: number | undefined, q: Pick<Water, 'y'>) =>
  level !== undefined && Math.abs(q.y - level) < 0.001;
/** The light in the open air: daylight last. */
export function lightAt(w: World, x: number, y: number, z: number, out: Float32Array | number[]) {
  const g = gridOf(w);
  const lg = lampGridOf(w);
  const l = lamplight(lg, g, x, y, z, -1);
  out[0] = l[0] < 0.9 ? l[0] : 0.9;
  out[1] = l[1] < 0.9 ? l[1] : 0.9;
  out[2] = l[2] < 0.9 ? l[2] : 0.9;
  out[3] = daylight(g, x, y, z, -1);
}
export function sunny(w: World, x: number, y: number, z: number) {
  const g = gridOf(w);
  const [sx, sy, sz] = w.sun;
  return !castAny(g, x, y, z, sx, sy, sz, sx ? 1 / sx : 0, sy ? 1 / sy : 0, sz ? 1 / sz : 0, 60);
}

/** Whether a point is in something solid and drawn. */
export function inside(w: World, x: number, y: number, z: number, not = -1): boolean {
  return insideGrid(gridOf(w), x, y, z, not);
}

export function insideGrid(g: BakeGrid, x: number, y: number, z: number, not = -1): boolean {
  const i = Math.floor(x + g.hw);
  const k = Math.floor(z + g.hd);
  if (i < 0 || k < 0 || i >= g.w || k >= g.d) return y < 0;
  const c = k * g.w + i;
  if (y < g.h[c]) return true;
  if (y >= g.cellMaxY[c] || y <= g.cellMinY[c]) return false;
  const cbox = g.cbox;
  const cid = g.cid;
  for (let j = g.start[c], e = g.start[c + 1]; j < e; j++) {
    const o = j * 6;
    if (
      y > cbox[o + 1] &&
      y < cbox[o + 4] &&
      cid[j] !== not &&
      x > cbox[o] &&
      x < cbox[o + 3] &&
      z > cbox[o + 2] &&
      z < cbox[o + 5]
    )
      return true;
  }
  return false;
}

/** Decoration near a place: trims and floors that stand a little proud of what balls hit. */
export function decoNear(w: World) {
  const hw = w.w / 2;
  const hd = w.d / 2;
  const ox = Math.floor(-hw / 2) - 2;
  const oz = Math.floor(-hd / 2) - 2;
  const gw = Math.ceil(w.w / 2) + 5;
  const gd = Math.ceil(w.d / 2) + 5;
  const cells: (Box[] | undefined)[] = new Array(gw * gd);
  const boxes = w.boxes;
  for (let idx = 0; idx < boxes.length; idx++) {
    const b = boxes[idx];
    if (!b.deco || b.axle || b.hide || b.glow || b.rx || b.ry || b.rz) continue;
    const i0 = Math.floor(b.x0 / 2) - ox;
    const i1 = Math.floor(b.x1 / 2) - ox;
    const k0 = Math.floor(b.z0 / 2) - oz;
    const k1 = Math.floor(b.z1 / 2) - oz;
    const ci0 = i0 < 0 ? 0 : i0;
    const ci1 = i1 >= gw ? gw - 1 : i1;
    const ck0 = k0 < 0 ? 0 : k0;
    const ck1 = k1 >= gd ? gd - 1 : k1;
    for (let k = ck0; k <= ck1; k++) {
      const row = k * gw;
      for (let i = ci0; i <= ci1; i++) {
        const c = row + i;
        const q = cells[c];
        if (q) q.push(b);
        else cells[c] = [b];
      }
    }
  }
  const none: Box[] = [];
  return (x: number, z: number) => {
    const i = Math.floor(x / 2) - ox;
    const k = Math.floor(z / 2) - oz;
    if (i < 0 || k < 0 || i >= gw || k >= gd) return none;
    return cells[k * gw + i] ?? none;
  };
}

/** Small props may disappear at a distance. Only permanent surfaces can hide other faces. */
function detailOf(b: Box) {
  // Whatever hides somebody is there from any distance.
  if (!b.deco || b.veil) return 0;
  const dx = b.x1 - b.x0;
  const dy = b.y1 - b.y0;
  const dz = b.z1 - b.z0;
  const max = Math.max(dx, dy, dz);
  const min = Math.min(dx, dy, dz);
  const mid = dx + dy + dz - max - min;
  if (b.glow) return max <= 0.35 ? 2 : 0;
  if (max <= 0.65 || (mid <= 0.2 && max <= 2.4) || mid <= 0.14) return 2;
  return (max <= 1.6 && min <= 0.65) || (mid <= 0.6 && max <= 3.5) ? 1 : 0;
}

type DecoGrid = { start: Int32Array; dbox: Float64Array; maxY: Float32Array; minY: Float32Array; yMask: Uint32Array };
/** Compact 1 m spatial grid for non-rotated decoration boxes, used inside bake() for fast filled() queries. */
function makeDecoGrid(w: World, yBase: Int16Array, detail: Uint8Array): DecoGrid {
  const W = w.w;
  const D = w.d;
  const hw = W / 2;
  const hd = D / 2;
  const cells = W * D;
  const boxes = w.boxes;
  const wb = w.grid.b;
  const nBoxes = boxes.length;
  const eligIdx = new Int32Array(nBoxes);
  const eligBounds = new Int32Array(nBoxes * 4);
  let nElig = 0;
  const start = new Int32Array(cells + 1);
  for (let idx = 0; idx < nBoxes; idx++) {
    const b = boxes[idx];
    if (!b.deco || detail[idx] || b.axle || b.hide || b.glow || b.rx || b.ry || b.rz) continue;
    const o6 = idx * 6;
    let i0 = Math.floor(wb[o6] + hw);
    let i1 = Math.floor(wb[o6 + 3] + hw);
    let k0 = Math.floor(wb[o6 + 2] + hd);
    let k1 = Math.floor(wb[o6 + 5] + hd);
    if (i0 < 0) i0 = 0;
    if (i1 >= W) i1 = W - 1;
    if (k0 < 0) k0 = 0;
    if (k1 >= D) k1 = D - 1;
    if (i0 > i1 || k0 > k1) continue;
    const e4 = nElig * 4;
    eligIdx[nElig++] = idx;
    eligBounds[e4] = i0;
    eligBounds[e4 + 1] = i1;
    eligBounds[e4 + 2] = k0;
    eligBounds[e4 + 3] = k1;
    for (let k = k0; k <= k1; k++) {
      const row = k * W + 1;
      for (let i = i0; i <= i1; i++) start[row + i]++;
    }
  }
  for (let c = 0; c < cells; c++) start[c + 1] += start[c];
  const total = start[cells];
  const dbox = new Float64Array(total * 6);
  const maxY = new Float32Array(cells).fill(-1e9);
  const minY = new Float32Array(cells).fill(1e9);
  const yMask = new Uint32Array(cells);
  const cursor = start.slice(0, cells);
  for (let e = 0; e < nElig; e++) {
    const o6 = eligIdx[e] * 6;
    const e4 = e * 4;
    const i0 = eligBounds[e4];
    const i1 = eligBounds[e4 + 1];
    const k0 = eligBounds[e4 + 2];
    const k1 = eligBounds[e4 + 3];
    const x0 = wb[o6];
    const y0 = wb[o6 + 1];
    const z0 = wb[o6 + 2];
    const x1 = wb[o6 + 3];
    const y1 = wb[o6 + 4];
    const z1 = wb[o6 + 5];
    for (let k = k0; k <= k1; k++) {
      const row = k * W;
      for (let i = i0; i <= i1; i++) {
        const c = row + i;
        const o = cursor[c]++ * 6;
        dbox[o] = x0;
        dbox[o + 1] = y0;
        dbox[o + 2] = z0;
        dbox[o + 3] = x1;
        dbox[o + 4] = y1;
        dbox[o + 5] = z1;
        if (y1 > maxY[c]) maxY[c] = y1;
        if (y0 < minY[c]) minY[c] = y0;
        const base = yBase[c];
        let b0 = Math.floor((y0 - base) * 2);
        let b1 = Math.floor((y1 - base) * 2);
        if (b0 < 0) b0 = 0;
        else if (b0 > 31) b0 = 31;
        if (b1 < 0) b1 = 0;
        else if (b1 > 31) b1 = 31;
        yMask[c] = (yMask[c] | ((0xffffffff >>> (31 - (b1 - b0))) << b0)) >>> 0;
      }
    }
  }
  return { start, dbox, maxY, minY, yMask };
}

function sortByKey(arr: Int32Array, keys: Float64Array, lo: number, hi: number) {
  if (hi - lo <= 20) {
    for (let i = lo + 1; i <= hi; i++) {
      const id = arr[i];
      const kv = keys[i];
      let j = i - 1;
      while (j >= lo && keys[j] > kv) {
        arr[j + 1] = arr[j];
        keys[j + 1] = keys[j];
        j--;
      }
      arr[j + 1] = id;
      keys[j + 1] = kv;
    }
    return;
  }
  const mid = (lo + hi) >> 1;
  const pivot = keys[mid];
  let i = lo;
  let j = hi;
  while (i <= j) {
    while (keys[i] < pivot) i++;
    while (keys[j] > pivot) j--;
    if (i <= j) {
      const ti = arr[i];
      arr[i] = arr[j];
      arr[j] = ti;
      const tk = keys[i];
      keys[i] = keys[j];
      keys[j] = tk;
      i++;
      j--;
    }
  }
  if (lo < j) sortByKey(arr, keys, lo, j);
  if (i < hi) sortByKey(arr, keys, i, hi);
}

let sfHCap = 0;
let sfHKeys = new Int32Array(0);
let sfHHead = new Int32Array(0);
let sfHCnt = new Int32Array(0);
let sfUsed = new Int32Array(0);
let sfNext = new Int32Array(0);
let sfNodeBox = new Int32Array(0);
let sfGrp = new Int32Array(1024);
let sfGrpKeys = new Float64Array(1024);

/** Coincident faces flicker even after buried faces have been culled. Keep the
 * finish over the solid, then the later of two pieces. Only cut the shared area. */
function sharedFaces(w: World, detail: Uint8Array) {
  const holes = new Map<number, Rect[]>();
  const eps = 1e-6;
  const { boxes } = w;
  const wb = w.grid.b;
  const nBoxes = boxes.length;
  const hasShared = new Uint8Array(nBoxes);
  const permanent = new Uint8Array(nBoxes);
  const omit = (i: number, f: number, r: Rect) => {
    hasShared[i] |= 1 << f;
    const key = i * 6 + f;
    const list = holes.get(key);
    if (list) list.push(r);
    else holes.set(key, [r]);
  };
  const share = (aDeco: number, i: number, j: number, f: number, rect: Rect) => {
    const behind = aDeco === isDeco[j] ? Math.min(i, j) : aDeco ? j : i;
    const front = behind === i ? j : i;
    // A face replacing part of a wall must survive distance culling. The rest
    // of the trim can still go into the ordinary detail mesh.
    if (detail[front] > detail[behind]) permanent[front] |= 1 << f;
    omit(behind, f, rect);
  };
  const eligible = new Int32Array(nBoxes);
  const isDeco = new Uint8Array(nBoxes);
  let nEl = 0;
  for (let i = 0; i < nBoxes; i++) {
    const b = boxes[i];
    if (!b.hide && !b.axle && !b.rx && !b.ry && !b.rz) {
      eligible[nEl++] = i;
      if (b.deco) isDeco[i] = 1;
    }
  }
  // Flat open-addressed hash table + linked list reused across all 6 faces and calls (zero Map / 1-element array
  // allocations).
  let hCap = 1024;
  while (hCap < nEl * 2 + 16) hCap <<= 1;
  if (sfHCap < hCap) {
    sfHCap = hCap;
    sfHKeys = new Int32Array(hCap);
    sfHHead = new Int32Array(hCap).fill(-1);
    sfHCnt = new Int32Array(hCap);
  }
  const needNodes = nEl * 2 + 16;
  if (sfNext.length < needNodes) {
    sfUsed = new Int32Array(needNodes);
    sfNext = new Int32Array(needNodes);
    sfNodeBox = new Int32Array(needNodes);
  }
  const hMask = sfHCap - 1;
  const hKeys = sfHKeys;
  const hHead = sfHHead;
  const hCnt = sfHCnt;
  const usedSlots = sfUsed;
  const nextNode = sfNext;
  const nodeBox = sfNodeBox;
  const planeOff = [3, 0, 4, 1, 5, 2];
  for (let f = 0; f < 6; f++) {
    const pOff = planeOff[f];
    let nUsed = 0;
    let nNodes = 0;
    const put = (bk: number, idx: number) => {
      let h = Math.imul(bk ^ (bk >>> 16), 2246822519);
      let slot = (h ^ (h >>> 13)) & hMask;
      while (hHead[slot] >= 0 && hKeys[slot] !== bk) slot = (slot + 1) & hMask;
      if (hHead[slot] < 0) {
        hKeys[slot] = bk;
        hCnt[slot] = 0;
        usedSlots[nUsed++] = slot;
      }
      const nd = nNodes++;
      nodeBox[nd] = idx;
      nextNode[nd] = hHead[slot];
      hHead[slot] = nd;
      hCnt[slot]++;
    };
    for (let k = 0; k < nEl; k++) {
      const i = eligible[k];
      const v = wb[i * 6 + pOff];
      const scaled = v * 1e4;
      const bk = Math.round(scaled);
      put(bk, i);
      const frac = scaled - bk;
      if (frac > 0.48) put(bk + 1, i);
      else if (frac < -0.48) put(bk - 1, i);
    }
    const sortOff = f < 2 ? 2 : 0;
    const endOff = f < 2 ? 5 : 3;
    const u0Off = f < 2 ? 1 : 0;
    const u1Off = u0Off + 3;
    const v0Off = f < 4 ? 2 : 1;
    const v1Off = v0Off + 3;
    for (let u = 0; u < nUsed; u++) {
      const slot = usedSlots[u];
      const runLen = hCnt[slot];
      if (runLen > 1) {
        if (sfGrp.length < runLen) {
          sfGrp = new Int32Array(runLen * 2);
          sfGrpKeys = new Float64Array(runLen * 2);
        }
        const grp = sfGrp;
        const grpKeys = sfGrpKeys;
        let p = 0;
        for (let nd = hHead[slot]; nd >= 0; nd = nextNode[nd]) {
          const id = nodeBox[nd];
          grp[p] = id;
          grpKeys[p] = wb[id * 6 + sortOff];
          p++;
        }
        if (runLen <= 32) {
          for (let aIdx = 0; aIdx < runLen; aIdx++) {
            const i = grp[aIdx];
            const oa = i * 6;
            const av = wb[oa + pOff];
            const au0 = wb[oa + u0Off];
            const au1 = wb[oa + u1Off];
            const av0 = wb[oa + v0Off];
            const av1 = wb[oa + v1Off];
            const aDeco = isDeco[i];
            for (let bIdx = aIdx + 1; bIdx < runLen; bIdx++) {
              const j = grp[bIdx];
              const ob = j * 6;
              if (Math.abs(av - wb[ob + pOff]) >= eps) continue;
              const u0 = au0 > wb[ob + u0Off] ? au0 : wb[ob + u0Off];
              const u1 = au1 < wb[ob + u1Off] ? au1 : wb[ob + u1Off];
              if (u1 - u0 <= eps) continue;
              const v0 = av0 > wb[ob + v0Off] ? av0 : wb[ob + v0Off];
              const v1 = av1 < wb[ob + v1Off] ? av1 : wb[ob + v1Off];
              if (v1 - v0 <= eps) continue;
              share(aDeco, i, j, f, [u0, v0, u1, v1]);
            }
          }
        } else {
          sortByKey(grp, grpKeys, 0, runLen - 1);
          for (let aIdx = 0; aIdx < runLen; aIdx++) {
            const i = grp[aIdx];
            const oa = i * 6;
            const aEnd = wb[oa + endOff] - eps;
            const av = wb[oa + pOff];
            const au0 = wb[oa + u0Off];
            const au1 = wb[oa + u1Off];
            const av0 = wb[oa + v0Off];
            const av1 = wb[oa + v1Off];
            const aDeco = isDeco[i];
            for (let bIdx = aIdx + 1; bIdx < runLen; bIdx++) {
              if (grpKeys[bIdx] >= aEnd) break;
              const j = grp[bIdx];
              const ob = j * 6;
              if (Math.abs(av - wb[ob + pOff]) >= eps) continue;
              const u0 = au0 > wb[ob + u0Off] ? au0 : wb[ob + u0Off];
              const u1 = au1 < wb[ob + u1Off] ? au1 : wb[ob + u1Off];
              if (u1 - u0 <= eps) continue;
              const v0 = av0 > wb[ob + v0Off] ? av0 : wb[ob + v0Off];
              const v1 = av1 < wb[ob + v1Off] ? av1 : wb[ob + v1Off];
              if (v1 - v0 <= eps) continue;
              share(aDeco, i, j, f, [u0, v0, u1, v1]);
            }
          }
        }
      }
      hHead[slot] = -1;
    }
  }

  // Rock ledges can also be flush with a step in the hillside.
  const th = w.terrain.h;
  const W = w.w;
  const D = w.d;
  const hw = W / 2;
  const hd = D / 2;
  const hSet = new Set<number>();
  const rowMaxH = new Float32Array(D).fill(-1e9);
  const colMaxH = new Float32Array(W).fill(-1e9);
  let maxH = -1e9;
  let lastH = NaN;
  for (let k = 0; k < D; k++) {
    const row = k * W;
    let rMx = -1e9;
    for (let i = 0; i < W; i++) {
      const v = th[row + i];
      if (v > rMx) rMx = v;
      if (v > colMaxH[i]) colMaxH[i] = v;
      if (v !== lastH) {
        lastH = v;
        hSet.add(Math.round(v * 1e4));
        if (v > maxH) maxH = v;
      }
    }
    rowMaxH[k] = rMx;
  }
  const gAt = (x: number, z: number) => {
    const ci = x + hw;
    const ck = z + hd;
    return ci < 0 || ck < 0 || ci >= W || ck >= D ? 0 : th[ck * W + ci];
  };
  for (let k = 0; k < nEl; k++) {
    const i = eligible[k];
    const o = i * 6;
    const x0 = wb[o];
    const y0 = wb[o + 1];
    const z0 = wb[o + 2];
    const x1 = wb[o + 3];
    const y1 = wb[o + 4];
    const z1 = wb[o + 5];
    if (y0 >= maxH && y1 > maxH + eps) continue;
    const xStart = Math.floor(x0);
    const xEnd = Math.ceil(x1);
    const zStart = Math.floor(z0);
    const zEnd = Math.ceil(z1);
    if (hSet.has(Math.round(y1 * 1e4))) {
      for (let x = xStart; x < x1; x++) {
        for (let z = zStart; z < z1; z++) {
          if (Math.abs(y1 - gAt(x, z)) < eps) omit(i, 2, [x, z, x + 1, z + 1]);
        }
      }
    }
    if (y0 < maxH) {
      const rx1 = Math.round(x1);
      if (Math.abs(x1 - rx1) < eps) {
        const x = rx1 - 1;
        const ci = x + hw;
        if (x >= xStart && x < x1 && ci >= 0 && ci < W && colMaxH[ci] > y0) {
          for (let z = zStart; z < zEnd; z++) {
            if (z < z1) {
              const y = gAt(x, z);
              if (y > y0) omit(i, 0, [y0, z, y, z + 1]);
            }
          }
        }
      }
      const rx0 = Math.round(x0);
      if (Math.abs(x0 - rx0) < eps) {
        const x = rx0;
        const ci = x + hw;
        if (x >= xStart && x < x1 && ci >= 0 && ci < W && colMaxH[ci] > y0) {
          for (let z = zStart; z < zEnd; z++) {
            if (z < z1) {
              const y = gAt(x, z);
              if (y > y0) omit(i, 1, [y0, z, y, z + 1]);
            }
          }
        }
      }
      const rz1 = Math.round(z1);
      if (Math.abs(z1 - rz1) < eps) {
        const z = rz1 - 1;
        const ck = z + hd;
        if (z >= zStart && z < z1 && ck >= 0 && ck < D && rowMaxH[ck] > y0) {
          for (let x = xStart; x < xEnd; x++) {
            if (x < x1) {
              const y = gAt(x, z);
              if (y > y0) omit(i, 4, [x, y0, x + 1, y]);
            }
          }
        }
      }
      const rz0 = Math.round(z0);
      if (Math.abs(z0 - rz0) < eps) {
        const z = rz0;
        const ck = z + hd;
        if (z >= zStart && z < z1 && ck >= 0 && ck < D && rowMaxH[ck] > y0) {
          for (let x = xStart; x < xEnd; x++) {
            if (x < x1) {
              const y = gAt(x, z);
              if (y > y0) omit(i, 5, [x, y0, x + 1, y]);
            }
          }
        }
      }
    }
  }
  return { holes, hasShared, permanent };
}

/** Maximum per-channel difference (out of 255) allowed when merging coplanar quads with linear lighting/bounce. */
const MERGE_TOL_L = 8;
const MERGE_TOL_O = 13;
/**
 * Whether `actual` matches the triangle-linear interpolation of the four corners at `(u, v)` in every channel up to
 * `ch`.
 */
function fitsPacked(
  c00: number,
  c10: number,
  c11: number,
  c01: number,
  diag02: boolean,
  u: number,
  v: number,
  actual: number,
  ch: number,
  tol: number,
) {
  for (let s = 0; s < ch * 8; s += 8) {
    const a00 = (c00 >>> s) & 255;
    const a10 = (c10 >>> s) & 255;
    const a11 = (c11 >>> s) & 255;
    const a01 = (c01 >>> s) & 255;
    const got = (actual >>> s) & 255;
    const est = diag02
      ? u >= v
        ? a00 + u * (a10 - a00) + v * (a11 - a10)
        : a00 + v * (a01 - a00) + u * (a11 - a01)
      : u + v <= 1
        ? a00 + u * (a10 - a00) + v * (a01 - a00)
        : a11 + (1 - u) * (a01 - a11) + (1 - v) * (a10 - a11);
    if (Math.abs(est - got) > tol) return false;
  }
  return true;
}

const packLight = (r: number, g: number, b: number, a: number) => {
  const qr = r <= 0 ? 0 : r >= 2 ? 255 : (r * 127.5 + 0.5) | 0;
  const qg = g <= 0 ? 0 : g >= 2 ? 255 : (g * 127.5 + 0.5) | 0;
  const qb = b <= 0 ? 0 : b >= 2 ? 255 : (b * 127.5 + 0.5) | 0;
  const qa = a <= 0 ? 0 : a >= 1 ? 255 : (a * 255 + 0.5) | 0;
  return (qr | (qg << 8) | (qb << 16) | (qa << 24)) >>> 0;
};
const DAY = packLight(0, 0, 0, 1);
const GLOW = packLight(1.6, 1.6, 1.6, 0);
const bright = (l: number) => (l >>> 24) + ((l & 255) + ((l >> 8) & 255)) * 0.5;
const avg2Packed = (a: number, b: number) =>
  ((((a & 255) + (b & 255) + 1) >> 1) |
    (((((a >> 8) & 255) + ((b >> 8) & 255) + 1) >> 1) << 8) |
    (((((a >> 16) & 255) + ((b >> 16) & 255) + 1) >> 1) << 16) |
    ((((a >>> 24) + (b >>> 24) + 1) >> 1) << 24)) >>>
  0;
const avg4Packed = (a: number, b: number, c: number, d: number) =>
  ((((a & 255) + (b & 255) + (c & 255) + (d & 255) + 2) >> 2) |
    (((((a >> 8) & 255) + ((b >> 8) & 255) + ((c >> 8) & 255) + ((d >> 8) & 255) + 2) >> 2) << 8) |
    (((((a >> 16) & 255) + ((b >> 16) & 255) + ((c >> 16) & 255) + ((d >> 16) & 255) + 2) >> 2) << 16) |
    ((((a >>> 24) + (b >>> 24) + (c >>> 24) + (d >>> 24) + 2) >> 2) << 24)) >>>
  0;

class MeshOut {
  n = 0;
  cap: number;
  pos: Float32Array;
  nor: Int8Array;
  col: Uint16Array;
  light: Uint8Array;
  bounce: Uint8Array;
  in = 0;
  icap: number;
  idx: Uint32Array;
  constructor(cap = 1 << 16) {
    this.cap = cap;
    this.icap = cap * 2;
    this.pos = new Float32Array(cap * 3);
    this.nor = new Int8Array(cap * 4);
    this.col = new Uint16Array(cap * 4);
    this.light = new Uint8Array(cap * 4);
    this.bounce = new Uint8Array(cap * 4);
    this.idx = new Uint32Array(this.icap);
  }
  private grow() {
    this.cap *= 2;
    const g = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array>(o: T, n: T) => {
      n.set(o as never);
      return n;
    };
    this.pos = g(this.pos, new Float32Array(this.cap * 3));
    this.nor = g(this.nor, new Int8Array(this.cap * 4));
    this.col = g(this.col, new Uint16Array(this.cap * 4));
    this.light = g(this.light, new Uint8Array(this.cap * 4));
    this.bounce = g(this.bounce, new Uint8Array(this.cap * 4));
  }
  private growIdx() {
    this.icap *= 2;
    const next = new Uint32Array(this.icap);
    next.set(this.idx);
    this.idx = next;
  }
  quadVerts(
    P: Float64Array,
    nx: number,
    ny: number,
    nz: number,
    c: readonly number[],
    L: number[],
    O: number[],
    diag02: boolean,
  ) {
    if (this.n + 4 > this.cap) this.grow();
    if (this.in + 6 > this.icap) this.growIdx();
    const a = this.n;
    this.n = a + 4;
    const pos = this.pos;
    const nor = this.nor;
    const col = this.col;
    const light = this.light;
    const bounce = this.bounce;
    const nxi = nx * 127;
    const nyi = ny * 127;
    const nzi = nz * 127;
    const cr = c[0] * 65535;
    const cg = c[1] * 65535;
    const cb = c[2] * 65535;
    for (let i = 0; i < 4; i++) {
      const p = (a + i) * 3;
      const o = (a + i) * 4;
      const pi = i * 3;
      pos[p] = P[pi];
      pos[p + 1] = P[pi + 1];
      pos[p + 2] = P[pi + 2];
      nor[o] = nxi;
      nor[o + 1] = nyi;
      nor[o + 2] = nzi;
      col[o] = cr;
      col[o + 1] = cg;
      col[o + 2] = cb;
      col[o + 3] = 65535;
      const l = L[i];
      const ob = O[i];
      light[o] = l & 255;
      light[o + 1] = (l >> 8) & 255;
      light[o + 2] = (l >> 16) & 255;
      light[o + 3] = l >>> 24;
      bounce[o] = ob & 255;
      bounce[o + 1] = (ob >> 8) & 255;
      bounce[o + 2] = (ob >> 16) & 255;
    }
    const idx = this.idx;
    const k = this.in;
    this.in = k + 6;
    if (diag02) {
      idx[k] = a;
      idx[k + 1] = a + 1;
      idx[k + 2] = a + 2;
      idx[k + 3] = a;
      idx[k + 4] = a + 2;
      idx[k + 5] = a + 3;
    } else {
      idx[k] = a + 1;
      idx[k + 1] = a + 2;
      idx[k + 2] = a + 3;
      idx[k + 3] = a + 1;
      idx[k + 4] = a + 3;
      idx[k + 5] = a;
    }
  }
  /** Fast flat-lit quad writer (avoids P[], L[], O[] indirection for flat props). */
  flatQuad(
    f: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    x3: number,
    y3: number,
    z3: number,
    cr: number,
    cg: number,
    cb: number,
    l: number,
    ob: number,
  ) {
    if (this.n + 4 > this.cap) this.grow();
    if (this.in + 6 > this.icap) this.growIdx();
    const a = this.n;
    this.n = a + 4;
    const pos = this.pos;
    const nor = this.nor;
    const col = this.col;
    const light = this.light;
    const bounce = this.bounce;
    const p = a * 3;
    const o = a * 4;
    pos[p] = x0;
    pos[p + 1] = y0;
    pos[p + 2] = z0;
    pos[p + 3] = x1;
    pos[p + 4] = y1;
    pos[p + 5] = z1;
    pos[p + 6] = x2;
    pos[p + 7] = y2;
    pos[p + 8] = z2;
    pos[p + 9] = x3;
    pos[p + 10] = y3;
    pos[p + 11] = z3;
    const nxi = NX[f] * 127;
    const nyi = NY[f] * 127;
    const nzi = NZ[f] * 127;
    const l0 = l & 255;
    const l1 = (l >> 8) & 255;
    const l2 = (l >> 16) & 255;
    const l3 = l >>> 24;
    const b0 = ob & 255;
    const b1 = (ob >> 8) & 255;
    const b2 = (ob >> 16) & 255;
    for (let i = 0; i < 16; i += 4) {
      nor[o + i] = nxi;
      nor[o + i + 1] = nyi;
      nor[o + i + 2] = nzi;
      col[o + i] = cr;
      col[o + i + 1] = cg;
      col[o + i + 2] = cb;
      col[o + i + 3] = 65535;
      light[o + i] = l0;
      light[o + i + 1] = l1;
      light[o + i + 2] = l2;
      light[o + i + 3] = l3;
      bounce[o + i] = b0;
      bounce[o + i + 1] = b1;
      bounce[o + i + 2] = b2;
    }
    const idx = this.idx;
    const k = this.in;
    this.in = k + 6;
    idx[k] = a;
    idx[k + 1] = a + 1;
    idx[k + 2] = a + 2;
    idx[k + 3] = a;
    idx[k + 4] = a + 2;
    idx[k + 5] = a + 3;
  }
  done(): Baked {
    const n = this.n;
    if (n * 5 < this.cap * 2) {
      return {
        pos: this.pos.slice(0, n * 3),
        nor: this.nor.slice(0, n * 4),
        col: this.col.slice(0, n * 4),
        light: this.light.slice(0, n * 4),
        bounce: this.bounce.slice(0, n * 4),
        idx: this.idx.slice(0, this.in),
      };
    }
    return {
      pos: this.pos.subarray(0, n * 3),
      nor: this.nor.subarray(0, n * 4),
      col: this.col.subarray(0, n * 4),
      light: this.light.subarray(0, n * 4),
      bounce: this.bounce.subarray(0, n * 4),
      idx: this.idx.subarray(0, this.in),
    };
  }
}

const WHITE: readonly [number, number, number] = [1, 1, 1];
const SUN_MASK = 65535;

/** Plain (non-generator) baker class so V8 optimizes every hot loop at full TurboFan speed. */
class Baker {
  readonly w: World;
  readonly textured: boolean;
  readonly bGrid: BakeGrid;
  readonly lGrid: LampGrid;
  readonly dGrid: DecoGrid;
  readonly shared: Map<number, Rect[]>;
  readonly hasShared: Uint8Array;
  readonly permanent: Uint8Array;
  readonly detail: Uint8Array;
  readonly country: ReturnType<typeof countryOf>;
  readonly hw: number;
  readonly hd: number;
  readonly W: number;
  readonly D: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly sunZ: number;
  readonly sunIx: number;
  readonly sunIy: number;
  readonly sunIz: number;
  readonly groundRgb: readonly number[];
  readonly doBounce: boolean;
  readonly tolL: number;
  readonly tolO: number;
  readonly defaultSeg: number;
  readonly rayTable: FaceRay[][];
  readonly skyCounts: number[];
  readonly rayCount: number;
  readonly bounceInvN: number;
  readonly invFar: number;
  readonly sunRayMax: number;

  out: MeshOut;
  readonly fixed: MeshOut;
  readonly gOut: MeshOut | null;
  readonly nearOut: MeshOut | null;
  readonly midOut: MeshOut | null;
  readonly wheels = new Map<Mechanism, MeshOut>();
  readonly topColors: (readonly number[])[];
  readonly waterY: Float32Array;
  /** The height of deep water, if there is any, and how far down the soil is drawn: to the bottom of it. */
  private sea?: number;
  private floor = BEDROCK;
  readonly groundData: Uint8Array | null;
  readonly lightData: Uint8Array | null;
  readonly bounceData: Uint8Array | null;
  readonly vis: Uint8Array;
  readonly openV: Int32Array;
  readonly isOpenMask: Uint8Array;
  readonly openClear: Uint8Array;
  readonly openY: Float32Array;
  readonly tL: Uint32Array;
  readonly tO: Uint32Array;

  noLap = false;
  private sData: Uint32Array;
  private sLen = 0;
  private cCap: number;
  private cMask: number;
  private cCount = 0;
  private cKeys: Int32Array;
  private cVals: Int32Array;
  private cMap: Map<number, number> | null;
  private sunKeys = new Int32Array(SUN_MASK + 1);
  private sunVals = new Uint8Array(SUN_MASK + 1);
  private soilCache = new Map<string, readonly number[]>();
  private colCache = new Map<string, readonly number[]>();
  private P = new Float64Array(12);
  private L = [0, 0, 0, 0];
  private O = [0, 0, 0, 0];
  private M3 = [0, 0, 0];
  private Q = [0, 0, 0];
  private gCell = new Uint8Array(64);
  private gL = new Uint32Array(81);
  private gO = new Uint32Array(81);
  private gDone = new Uint8Array(81);
  private wallSeenGen: Uint32Array;
  private wallGen = 0;
  readonly rideLight: number;

  constructor(w: World, textured: boolean) {
    this.w = w;
    this.textured = textured;
    this.bGrid = gridOf(w);
    this.lGrid = lampGridOf(w);
    this.detail = textured ? Uint8Array.from(w.boxes, detailOf) : new Uint8Array(w.boxes.length);
    const sf = sharedFaces(w, this.detail);
    this.dGrid = makeDecoGrid(w, this.bGrid.yBase, this.detail);
    this.shared = sf.holes;
    this.hasShared = sf.hasShared;
    this.permanent = sf.permanent;
    this.country = countryOf(w);
    this.W = w.w;
    this.D = w.d;
    this.hw = w.w / 2;
    this.hd = w.d / 2;
    this.sunX = w.sun[0];
    this.sunY = w.sun[1];
    this.sunZ = w.sun[2];
    this.sunIx = this.sunX ? 1 / this.sunX : 0;
    this.sunIy = this.sunY ? 1 / this.sunY : 0;
    this.sunIz = this.sunZ ? 1 / this.sunZ : 0;
    this.groundRgb = rgb(w.palette.ground);
    this.doBounce = !w.lamps.some(l => l.night);
    this.rideLight = !this.doBounce ? packLight(0.66, 0.66, 0.66, 1) : DAY;
    this.tolL = textured ? 14 : MERGE_TOL_L;
    this.tolO = textured ? 20 : MERGE_TOL_O;
    this.defaultSeg = textured ? 6.0 : 1.5;
    this.rayTable = textured ? FAST_RAYS : FACE_RAYS;
    this.skyCounts = textured ? FAST_SKY_COUNT : FACE_SKY_COUNT;
    this.rayCount = textured ? 2 : 8;
    this.bounceInvN = textured ? 1 / 2.5 : 1 / 8;
    this.invFar = textured ? 1 / 5.0 : 1 / FAR;
    this.sunRayMax = textured ? 24 : 60;
    this.wallSeenGen = new Uint32Array(w.boxes.length);
    let cap = 1 << 15;
    const est = w.boxes.length * 3 + ((this.W * this.D) >> 1);
    while (cap < est && cap < 1 << 18) cap <<= 1;
    this.cCap = cap;
    this.cMask = cap - 1;
    this.cKeys = new Int32Array(textured ? cap : 1);
    this.cVals = new Int32Array(textured ? cap : 1).fill(-1);
    this.cMap = textured ? null : new Map();
    this.sData = new Uint32Array(Math.max(1 << 15, cap));

    const nBoxes = w.boxes.length;
    let outCap = 1 << 15;
    const outEst = nBoxes * 12 + this.W * this.D;
    while (outCap < outEst && outCap < 1 << 20) outCap <<= 1;
    let nearCap = 1 << 13;
    const nearEst = nBoxes * 8;
    while (nearCap < nearEst && nearCap < 1 << 20) nearCap <<= 1;
    this.out = new MeshOut(outCap);
    this.fixed = this.out;
    this.gOut = textured ? new MeshOut(1 << 13) : null;
    this.nearOut = textured ? new MeshOut(nearCap) : null;
    this.midOut = textured ? new MeshOut(1 << 14) : null;
    this.topColors = new Array<readonly number[]>(this.W * this.D);
    this.groundData = textured ? new Uint8Array(this.W * this.D * 4) : null;
    this.lightData = textured ? new Uint8Array((this.W + 1) * (this.D + 1) * 4) : null;
    this.bounceData = textured ? new Uint8Array((this.W + 1) * (this.D + 1) * 4) : null;
    const vCount = (this.W + 1) * (this.D + 1);
    this.vis = new Uint8Array(textured ? this.W * this.D : 0);
    this.openV = new Int32Array(textured ? vCount : 0).fill(-1);
    this.isOpenMask = new Uint8Array(textured ? vCount : 0);
    this.openClear = new Uint8Array(textured ? vCount : 0);
    this.openY = new Float32Array(textured ? vCount : 0);
    this.tL = new Uint32Array(textured ? this.W * this.D * 4 : 0);
    this.tO = new Uint32Array(textured ? this.W * this.D * 4 : 0);

    // Water is opaque, so ground tops and cliff sections completely beneath it are never seen. Not so the sea, which
    // anyone can dive in.
    const waterY = (this.waterY = new Float32Array(this.W * this.D).fill(-1e9));
    const hw = this.hw;
    const hd = this.hd;
    const W = this.W;
    const D = this.D;
    const h = w.terrain.h;
    const sea = (this.sea = seaLevel(w));
    this.floor =
      sea === undefined
        ? BEDROCK
        : Math.min(
            BEDROCK,
            h.reduce((low, y) => Math.min(low, y), 0),
          );
    for (const q of w.water) {
      if (isSea(sea, q)) continue;
      const i0 = Math.max(0, Math.ceil(q.x0 + hw));
      const i1 = Math.min(W, Math.floor(q.x1 + hw));
      const k0 = Math.max(0, Math.ceil(q.z0 + hd));
      const k1 = Math.min(D, Math.floor(q.z1 + hd));
      for (let k = k0; k < k1; k++) {
        for (let i = i0; i < i1; i++) {
          const c = k * W + i;
          if (q.y > waterY[c]) waterY[c] = q.y;
        }
      }
    }
    const { start, ids, b, see } = w.grid;
    for (let c = 0; c < W * D; c++) {
      if (waterY[c] <= h[c]) continue;
      const x = (c % W) - hw;
      const z = Math.floor(c / W) - hd;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const id = ids[j];
        const o = id * 6;
        if (see[id] || w.boxes[id].hide || b[o + 1] <= h[c] + 1 || b[o + 1] >= waterY[c]) continue;
        if (b[o] < x + 1 - 0.01 && b[o + 3] > x + 0.01 && b[o + 2] < z + 1 - 0.01 && b[o + 5] > z + 0.01) {
          waterY[c] = -1e9;
          break;
        }
      }
    }
  }

  private pushShade(l: number, o: number): number {
    const at = this.sLen;
    if (at + 2 > this.sData.length) {
      const next = new Uint32Array(this.sData.length * 2);
      next.set(this.sData);
      this.sData = next;
    }
    this.sData[at] = l;
    this.sData[at + 1] = o;
    this.sLen = at + 2;
    return at;
  }

  private rgbCached(s: string) {
    let r = this.soilCache.get(s);
    if (!r) this.soilCache.set(s, (r = rgb(s)));
    return r;
  }
  private boxColor(s: string) {
    let r = this.colCache.get(s);
    if (!r) this.colCache.set(s, (r = groundColour(s, this.w.backdrop.ground)));
    return r;
  }
  /** The bed goes on under the fence (seabed.ts), whatever the country out there says. */
  private outToSea(y: number) {
    return this.sea !== undefined && y < this.sea;
  }
  private beyond(x: number, z: number) {
    return this.country ? this.country.block(x, z, 1) : 0;
  }

  private cacheSetFast(k: number, val: number) {
    if (++this.cCount * 2 > this.cCap) {
      const oKeys = this.cKeys;
      const oVals = this.cVals;
      const oCap = this.cCap;
      this.cCap <<= 1;
      this.cMask = this.cCap - 1;
      const nKeys = (this.cKeys = new Int32Array(this.cCap));
      const nVals = (this.cVals = new Int32Array(this.cCap).fill(-1));
      const mask = this.cMask;
      for (let i = 0; i < oCap; i++) {
        const v = oVals[i];
        if (v < 0) continue;
        const ok = oKeys[i];
        let h = Math.imul(ok ^ (ok >>> 16), 2246822519);
        let slot = (h ^ (h >>> 13)) & mask;
        while (nVals[slot] >= 0) slot = (slot + 1) & mask;
        nKeys[slot] = ok;
        nVals[slot] = v;
      }
    }
    const cKeys = this.cKeys;
    const cVals = this.cVals;
    const mask = this.cMask;
    let h = Math.imul(k ^ (k >>> 16), 2246822519);
    let slot = (h ^ (h >>> 13)) & mask;
    while (cVals[slot] >= 0) {
      if (cKeys[slot] === k) {
        cVals[slot] = val;
        return;
      }
      slot = (slot + 1) & mask;
    }
    cKeys[slot] = k;
    cVals[slot] = val;
  }

  inSolid(x: number, y: number, z: number, not = -1): boolean {
    const g = this.bGrid;
    const i = Math.floor(x + g.hw);
    const k = Math.floor(z + g.hd);
    if (i < 0 || k < 0 || i >= g.w || k >= g.d) return y < 0;
    const c = k * g.w + i;
    if (y < g.h[c]) return true;
    if (y >= g.cellMaxY[c] || y <= g.cellMinY[c]) return false;
    let b = Math.floor((y - g.yBase[c]) * 2);
    if (b < 0) b = 0;
    else if (b > 31) b = 31;
    if (((g.yMask[c] >>> b) & 1) === 0) return false;
    const cbox = g.cbox;
    const cid = g.cid;
    for (let j = g.start[c], e = g.start[c + 1]; j < e; j++) {
      const o = j * 6;
      if (
        y > cbox[o + 1] &&
        y < cbox[o + 4] &&
        cid[j] !== not &&
        x > cbox[o] &&
        x < cbox[o + 3] &&
        z > cbox[o + 2] &&
        z < cbox[o + 5]
      )
        return true;
    }
    return false;
  }

  filled(x: number, y: number, z: number, not: number): boolean {
    const g = this.bGrid;
    const i = Math.floor(x + g.hw);
    const k = Math.floor(z + g.hd);
    if (i < 0 || k < 0 || i >= g.w || k >= g.d) return y < 0;
    const c = k * g.w + i;
    if (y < g.h[c]) return true;
    let b = Math.floor((y - g.yBase[c]) * 2);
    if (b < 0) b = 0;
    else if (b > 31) b = 31;
    const bit = 1 << b;
    if (g.yMask[c] & bit && y < g.cellMaxY[c] && y > g.cellMinY[c]) {
      const cbox = g.cbox;
      const cid = g.cid;
      for (let j = g.start[c], e = g.start[c + 1]; j < e; j++) {
        const o = j * 6;
        if (
          y > cbox[o + 1] &&
          y < cbox[o + 4] &&
          cid[j] !== not &&
          x > cbox[o] &&
          x < cbox[o + 3] &&
          z > cbox[o + 2] &&
          z < cbox[o + 5]
        )
          return true;
      }
    }
    const dg = this.dGrid;
    if (dg.yMask[c] & bit && y < dg.maxY[c] && y > dg.minY[c]) {
      const dbox = dg.dbox;
      for (let j = dg.start[c], e = dg.start[c + 1]; j < e; j++) {
        const o = j * 6;
        if (y > dbox[o + 1] && y < dbox[o + 4] && x > dbox[o] && x < dbox[o + 3] && z > dbox[o + 2] && z < dbox[o + 5])
          return true;
      }
    }
    return false;
  }

  /** Like filled(), but returns 0 (empty), 1 (terrain), or 2 (box, writing its bounds to fillX0..fillZ1). */
  private filledHit(x: number, y: number, z: number, not: number): number {
    const g = this.bGrid;
    const i = Math.floor(x + g.hw);
    const k = Math.floor(z + g.hd);
    if (i < 0 || k < 0 || i >= g.w || k >= g.d) return y < 0 ? 1 : 0;
    const c = k * g.w + i;
    if (y < g.h[c]) return 1;
    let b = Math.floor((y - g.yBase[c]) * 2);
    if (b < 0) b = 0;
    else if (b > 31) b = 31;
    const bit = 1 << b;
    if (g.yMask[c] & bit && y < g.cellMaxY[c] && y > g.cellMinY[c]) {
      const cbox = g.cbox;
      const cid = g.cid;
      for (let j = g.start[c], e = g.start[c + 1]; j < e; j++) {
        const o = j * 6;
        if (
          y > cbox[o + 1] &&
          y < cbox[o + 4] &&
          cid[j] !== not &&
          x > cbox[o] &&
          x < cbox[o + 3] &&
          z > cbox[o + 2] &&
          z < cbox[o + 5]
        ) {
          fillX0 = cbox[o];
          fillY0 = cbox[o + 1];
          fillZ0 = cbox[o + 2];
          fillX1 = cbox[o + 3];
          fillY1 = cbox[o + 4];
          fillZ1 = cbox[o + 5];
          return 2;
        }
      }
    }
    const dg = this.dGrid;
    if (dg.yMask[c] & bit && y < dg.maxY[c] && y > dg.minY[c]) {
      const dbox = dg.dbox;
      for (let j = dg.start[c], e = dg.start[c + 1]; j < e; j++) {
        const o = j * 6;
        if (
          y > dbox[o + 1] &&
          y < dbox[o + 4] &&
          x > dbox[o] &&
          x < dbox[o + 3] &&
          z > dbox[o + 2] &&
          z < dbox[o + 5]
        ) {
          fillX0 = dbox[o];
          fillY0 = dbox[o + 1];
          fillZ0 = dbox[o + 2];
          fillX1 = dbox[o + 3];
          fillY1 = dbox[o + 4];
          fillZ1 = dbox[o + 5];
          return 2;
        }
      }
    }
    return 0;
  }

  shade(x: number, y: number, z: number, f: number, mx: number, my: number, mz: number): number {
    const ox = NX[f] * 0.03;
    const oy = NY[f] * 0.03;
    const oz = NZ[f] * 0.03;
    const dxm = mx - x;
    const dym = my - y;
    const dzm = mz - z;
    let px = x + ox;
    let py = y + oy;
    let pz = z + oz;
    const l2 = dxm * dxm + dym * dym + dzm * dzm;
    let l = 0;
    if (l2 > 1e-12) {
      l = Math.sqrt(l2);
      const a = 0.02 / l < 1 ? 0.02 / l : 1;
      px += dxm * a;
      py += dym * a;
      pz += dzm * a;
    }
    let key32 = 0;
    let keyF = 0;
    if (this.textured) {
      const ix = (Math.round(px * 2.3) + 512) & 1023;
      const iy = (Math.round(py * 1.5) + 64) & 511;
      const iz = (Math.round(pz * 2.3) + 512) & 1023;
      key32 = ix | (iy << 10) | (iz << 19) | (f << 29);
      const cKeys = this.cKeys;
      const cVals = this.cVals;
      const mask = this.cMask;
      let h = Math.imul(key32 ^ (key32 >>> 16), 2246822519);
      let slot = (h ^ (h >>> 13)) & mask;
      for (;;) {
        const v = cVals[slot];
        if (v < 0) break;
        if (cKeys[slot] === key32) return v;
        slot = (slot + 1) & mask;
      }
      if (l > 0 && this.inSolid(px, py, pz)) {
        for (let i = 1; i <= 4; i++) {
          const u = (i * 0.13) / l < 0.9 ? (i * 0.13) / l : 0.9;
          px = x + ox + dxm * u;
          py = y + oy + dym * u;
          pz = z + oz + dzm * u;
          if (!this.inSolid(px, py, pz)) break;
        }
        const nix = (Math.round(px * 2.3) + 512) & 1023;
        const niy = (Math.round(py * 1.5) + 64) & 511;
        const niz = (Math.round(pz * 2.3) + 512) & 1023;
        key32 = nix | (niy << 10) | (niz << 19) | (f << 29);
        h = Math.imul(key32 ^ (key32 >>> 16), 2246822519);
        slot = (h ^ (h >>> 13)) & mask;
        for (;;) {
          const v = cVals[slot];
          if (v < 0) break;
          if (cKeys[slot] === key32) return v;
          slot = (slot + 1) & mask;
        }
      }
    } else {
      if (l > 0 && this.inSolid(px, py, pz)) {
        for (let i = 1; i <= 4; i++) {
          const u = (i * 0.13) / l < 0.9 ? (i * 0.13) / l : 0.9;
          px = x + ox + dxm * u;
          py = y + oy + dym * u;
          pz = z + oz + dzm * u;
          if (!this.inSolid(px, py, pz)) break;
        }
      }
      keyF =
        (((Math.round(px * 20) + 4096) * 4096 + Math.round(py * 20) + 1024) * 8192 + Math.round(pz * 20) + 4096) * 6 +
        f;
      const was = this.cMap!.get(keyF);
      if (was !== undefined) return was;
    }

    const g = this.bGrid;
    // Fast O(1) open-sky early-out for upward-facing surfaces when nothing within hemisphere reach is taller than py.
    if (f === 2) {
      if (this.textured) {
        const bi = Math.floor(px + g.hw) >> 2;
        const bk = Math.floor(pz + g.hd) >> 2;
        if (bi >= 0 && bk >= 0 && bi < g.bw4 && bk < g.bd4 && py >= g.block4ReachY[bk * g.bw4 + bi]) {
          const v = lamplight(this.lGrid, g, px, py, pz, 2);
          const at = this.pushShade(packLight(v[0], v[1], v[2], 1), 0);
          this.cacheSetFast(key32, at);
          return at;
        }
      } else {
        const bi = Math.floor(px + g.hw) >> 3;
        const bk = Math.floor(pz + g.hd) >> 3;
        if (bi >= 0 && bk >= 0 && bi < g.bw && bk < g.bd && py >= g.blockReachY[bk * g.bw + bi]) {
          const v = lamplight(this.lGrid, g, px, py, pz, 2);
          const at = this.pushShade(packLight(v[0], v[1], v[2], 1), 0);
          this.cMap!.set(keyF, at);
          return at;
        }
      }
    }

    let ao = 0;
    let of = 0;
    let br = 0;
    let bg = 0;
    let bb = 0;
    let skySum = 0;
    const rays = this.rayTable[f];
    const rCount = rays.length;
    const doBounce = this.doBounce;
    const bFar = this.textured ? 5.0 : BOUNCE_FAR;
    const invFar = this.invFar;
    const invReach = 1 / REACH;
    const invBounceFar2 = 1 / (bFar * bFar);
    const boxCol = g.boxCol;
    const W = this.W;
    const D = this.D;
    const hw = this.hw;
    const hd = this.hd;
    const { h, cap: caps, soil, turf } = this.w.terrain;
    const sunX = this.sunX;
    const sunY = this.sunY;
    const sunZ = this.sunZ;
    const sunIx = this.sunIx;
    const sunIy = this.sunIy;
    const sunIz = this.sunIz;
    const sunRayMax = this.sunRayMax;
    const sunKeys = this.sunKeys;
    const sunVals = this.sunVals;

    for (let r = 0; r < rCount; r++) {
      const ray = rays[r];
      of += ray.o;
      const hit = castBake3D(g, px, py, pz, ray.dx, ray.dy, ray.dz, ray.ix, ray.iy, ray.iz, ray.max);
      if (!hit) {
        if (ray.sky) skySum += 1;
        continue;
      }
      if (ray.sky) skySum += hitDist * invFar * (hitBox < 0 && f === 3 ? 1 : 0.55);
      if (hitDist < REACH) {
        const u = 1 - hitDist * invReach;
        ao += ray.o * (this.textured ? Math.sqrt(u) * (0.7 + 0.3 * u) : Math.pow(u, 0.7));
      }
      if (doBounce && hitDist < bFar) {
        let cr: number, cg: number, cb: number;
        const hnx = hitAxis === 0 ? hitSign : 0;
        const hny = hitAxis === 1 ? hitSign : 0;
        const hnz = hitAxis === 2 ? hitSign : 0;
        const hx = px + ray.dx * hitDist;
        const hy = py + ray.dy * hitDist;
        const hz = pz + ray.dz * hitDist;
        if (hitBox >= 0) {
          const bo = hitBox * 3;
          cr = boxCol[bo];
          cg = boxCol[bo + 1];
          cb = boxCol[bo + 2];
        } else {
          const ti = Math.floor(hx - hnx * 0.01 + hw);
          const tk = Math.floor(hz - hnz * 0.01 + hd);
          const tat = tk * W + ti;
          let tc: readonly number[];
          if (ti < 0 || tk < 0 || ti >= W || tk >= D) tc = this.groundRgb;
          else if (hny > 0) tc = this.topColors[tat] ?? groundColour(caps[tat], this.w.backdrop.ground);
          else tc = this.rgbCached(turf?.[tat] && hy > h[tat] - TURF ? turf[tat] : soil[tat]);
          cr = tc[0];
          cg = tc[1];
          cb = tc[2];
        }
        const facing = hnx * sunX + hny * sunY + hnz * sunZ;
        let sun = 0;
        if (facing > 0) {
          const sxp = hx + hnx * 0.02;
          const syp = hy + hny * 0.02;
          const szp = hz + hnz * 0.02;
          const sc = this.textured ? 0.25 : 0.5;
          const sk =
            ((Math.round(sxp * sc) + 512) & 1023) |
            (((Math.round(syp * sc) + 64) & 511) << 10) |
            (((Math.round(szp * sc) + 512) & 1023) << 19);
          const sh = Math.imul(sk ^ (sk >>> 16), 2246822519);
          const sslot = (sh ^ (sh >>> 13)) & SUN_MASK;
          let sv = sunKeys[sslot] === sk ? sunVals[sslot] : 0;
          if (sv === 0) {
            sv = castAny(g, sxp, syp, szp, sunX, sunY, sunZ, sunIx, sunIy, sunIz, sunRayMax) ? 1 : 2;
            sunKeys[sslot] = sk;
            sunVals[sslot] = sv;
          }
          if (sv === 2) sun = facing;
        }
        const e = (1.18 * sun + 0.62 * (hny > 0 ? 0.9 : hny < 0 ? 0.3 : 0.6)) * (1 - hitDist * hitDist * invBounceFar2);
        br += cr * e;
        bg += cg * e;
        bb += cb * e;
      }
    }
    // Analytic lower-hemisphere ground proximity AO + bounce for 2-ray vertical walls (replaces tracing a 3rd downward
    // ray).
    if (this.textured && f !== 2 && f !== 3) {
      const oDown = 0.69397;
      of += oDown;
      const gi = Math.floor(px + hw);
      const gk = Math.floor(pz + hd);
      const gh = gi >= 0 && gk >= 0 && gi < W && gk < D ? h[gk * W + gi] : 0;
      const dyG = py - gh;
      if (dyG > 0) {
        const dG = dyG * 1.389; // dyG / 0.72
        if (dG < REACH) {
          const u = 1 - dG * invReach;
          ao += oDown * Math.sqrt(u) * (0.7 + 0.3 * u);
        }
        if (doBounce && dG < bFar) {
          const tat = gi >= 0 && gk >= 0 && gi < W && gk < D ? gk * W + gi : -1;
          const tc = tat >= 0 ? (this.topColors[tat] ?? this.groundRgb) : this.groundRgb;
          const e = (0.7 * sunY + 0.56) * (1 - dG * dG * invBounceFar2);
          br += tc[0] * e;
          bg += tc[1] * e;
          bb += tc[2] * e;
        }
      }
    }
    const k = Math.max(0.32, 1 - (1.08 * ao) / of);
    const v = lamplight(this.lGrid, g, px, py, pz, f);
    const skyF = skySum / this.skyCounts[f];
    const d = 0.26 + 0.74 * (this.textured ? Math.sqrt(skyF) * (0.78 + 0.22 * skyF) : Math.pow(skyF, 0.65));
    const at = this.pushShade(
      packLight(v[0] * k, v[1] * k, v[2] * k, d * k),
      doBounce ? packLight(br * this.bounceInvN, bg * this.bounceInvN, bb * this.bounceInvN, 0) : 0,
    );
    if (this.textured) this.cacheSetFast(key32, at);
    else this.cMap!.set(keyF, at);
    return at;
  }

  shadeProp(b: Box): number {
    const mx = (b.x0 + b.x1) * 0.5;
    const my = (b.y0 + b.y1) * 0.5;
    const mz = (b.z0 + b.z1) * 0.5;
    let sx = mx;
    let sy = my;
    let sz = mz;
    let f = 2;
    if (!this.inSolid(mx, my + 0.03, mz)) {
      f = 2;
    } else if (!this.inSolid(mx, b.y1 + 0.03, mz)) {
      sy = b.y1;
      f = 2;
    } else if (!this.inSolid(b.x1 + 0.03, my, mz)) {
      sx = b.x1;
      f = 0;
    } else if (!this.inSolid(b.x0 - 0.03, my, mz)) {
      sx = b.x0;
      f = 1;
    } else if (!this.inSolid(mx, my, b.z1 + 0.03)) {
      sz = b.z1;
      f = 4;
    } else {
      sz = b.z0;
      f = 5;
    }
    if (this.textured) {
      // Snap flat-lit decorative prop probes onto a 1 m lattice so dense clusters of slats/bars share ambient lookups.
      const qx = Math.round(sx);
      const qy = Math.round(sy);
      const qz = Math.round(sz);
      if (!this.inSolid(qx + NX[f] * 0.03, qy + NY[f] * 0.03, qz + NZ[f] * 0.03)) {
        sx = qx;
        sy = qy;
        sz = qz;
      }
    }
    return this.shade(sx, sy, sz, f, sx, sy, sz);
  }

  /** Cull only when the whole face is covered. Separate bands of trim can cover
   * the corners, edge midpoints and centre while leaving most of a post exposed. */
  private buriedRect(ax: number, at: number, a: number, p: number, b: number, q: number, not: number): boolean {
    const u = (a + b) / 2;
    const v = (p + q) / 2;
    const hit = this.filledHit(ax === 0 ? at : u, ax === 0 ? u : ax === 1 ? at : v, ax === 2 ? at : v, not);
    if (!hit) return false;
    const eps = 1e-6;
    if (hit === 2) {
      return (
        a >= (ax === 0 ? fillY0 : fillX0) - eps &&
        b <= (ax === 0 ? fillY1 : fillX1) + eps &&
        p >= (ax === 2 ? fillY0 : fillZ0) - eps &&
        q <= (ax === 2 ? fillY1 : fillZ1) + eps
      );
    }
    // A step down anywhere along the face can expose it.
    const g = this.bGrid;
    const top = ax === 0 ? b : ax === 1 ? at : q;
    const i0 = Math.floor((ax === 0 ? at : a + eps) + g.hw);
    const i1 = Math.floor((ax === 0 ? at : b - eps) + g.hw);
    const k0 = Math.floor((ax === 2 ? at : p + eps) + g.hd);
    const k1 = Math.floor((ax === 2 ? at : q - eps) + g.hd);
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const h = i < 0 || k < 0 || i >= g.w || k >= g.d ? 0 : g.h[k * g.w + i];
        if (h < top - eps) return false;
      }
    }
    return true;
  }

  private emitFlatSide(
    dst: MeshOut,
    i: number,
    f: number,
    at: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    c: readonly number[],
    cr: number,
    cg: number,
    cb: number,
    l: number,
    ob: number,
    doLap: boolean,
    openAir: boolean,
  ) {
    if (i >= 0 && this.permanent[i] & (1 << f)) dst = this.fixed;
    const holes = i >= 0 && this.hasShared[i] & (1 << f) ? this.shared.get(i * 6 + f) : undefined;
    const ax = f >> 1;
    const pos = (f & 1) === 0;
    const atE = at + (pos ? 0.012 : -0.012);
    const flip = pos !== (ax === 1);
    if (!holes) {
      if (!openAir && this.buriedRect(ax, atE, u0, v0, u1, v1, -1)) return;
      if (doLap) {
        this.putQuad(ax, at, flip, u0, v0, u1, v1);
        this.L[0] = this.L[1] = this.L[2] = this.L[3] = l;
        this.O[0] = this.O[1] = this.O[2] = this.O[3] = ob;
        this.emitQuad(dst, f, c, true);
      } else {
        this.emitFlatRect(dst, f, ax, at, flip, u0, v0, u1, v1, cr, cg, cb, l, ob);
      }
    } else {
      for (const r of cut([u0, v0, u1, v1], holes)) {
        if (!openAir && this.buriedRect(ax, atE, r[0], r[1], r[2], r[3], -1)) continue;
        if (doLap) {
          this.putQuad(ax, at, flip, r[0], r[1], r[2], r[3]);
          this.L[0] = this.L[1] = this.L[2] = this.L[3] = l;
          this.O[0] = this.O[1] = this.O[2] = this.O[3] = ob;
          this.emitQuad(dst, f, c, true);
        } else {
          this.emitFlatRect(dst, f, ax, at, flip, r[0], r[1], r[2], r[3], cr, cg, cb, l, ob);
        }
      }
    }
  }

  /** Zero-closure fast path for flat-lit decorative boxes (near/mid props and glow boxes). */
  emitFlatBox(dst: MeshOut, b: Box, i: number, l: number, ob: number, doLap: boolean) {
    const c = this.boxColor(b.c);
    const cr = c[0] * 65535;
    const cg = c[1] * 65535;
    const cb = c[2] * 65535;
    const x0 = b.x0;
    const y0 = b.y0;
    const z0 = b.z0;
    const x1 = b.x1;
    const y1 = b.y1;
    const z1 = b.z1;
    // Fast O(1) open-air check: if the box (+1.5 cm margin) spans <= 2x2 cells with no overlapping terrain/boxes, skip
    // all 6 buriedRect calls.
    let openAir = false;
    const g = this.bGrid;
    const ci0 = Math.floor(x0 - 0.015 + g.hw);
    const ci1 = Math.floor(x1 + 0.015 + g.hw);
    if (ci1 - ci0 <= 1 && ci0 >= 0 && ci1 < g.w) {
      const ck0 = Math.floor(z0 - 0.015 + g.hd);
      const ck1 = Math.floor(z1 + 0.015 + g.hd);
      if (ck1 - ck0 <= 1 && ck0 >= 0 && ck1 < g.d) {
        const dg = this.dGrid;
        const yLo = y0 - 0.015;
        const yHi = y1 + 0.015;
        openAir = true;
        checkOpen: for (let ck = ck0; ck <= ck1; ck++) {
          const row = ck * g.w;
          for (let ci = ci0; ci <= ci1; ci++) {
            const cell = row + ci;
            if (
              yLo < g.h[cell] ||
              (yLo < g.cellMaxY[cell] && yHi > g.cellMinY[cell]) ||
              (yLo < dg.maxY[cell] && yHi > dg.minY[cell])
            ) {
              openAir = false;
              break checkOpen;
            }
          }
        }
      }
    }
    this.emitFlatSide(dst, i, 0, x1, y0, z0, y1, z1, c, cr, cg, cb, l, ob, doLap, openAir);
    this.emitFlatSide(dst, i, 1, x0, y0, z0, y1, z1, c, cr, cg, cb, l, ob, doLap, openAir);
    this.emitFlatSide(dst, i, 2, y1, x0, z0, x1, z1, c, cr, cg, cb, l, ob, doLap, openAir);
    this.emitFlatSide(dst, i, 3, y0, x0, z0, x1, z1, c, cr, cg, cb, l, ob, doLap, openAir);
    this.emitFlatSide(dst, i, 4, z1, x0, y0, x1, y1, c, cr, cg, cb, l, ob, doLap, openAir);
    this.emitFlatSide(dst, i, 5, z0, x0, y0, x1, y1, c, cr, cg, cb, l, ob, doLap, openAir);
  }

  private emitFlatRect(
    dst: MeshOut,
    f: number,
    ax: number,
    at: number,
    flip: boolean,
    a: number,
    p: number,
    b: number,
    q: number,
    cr: number,
    cg: number,
    cb: number,
    l: number,
    ob: number,
  ) {
    if (ax === 0) {
      if (flip) dst.flatQuad(f, at, a, p, at, b, p, at, b, q, at, a, q, cr, cg, cb, l, ob);
      else dst.flatQuad(f, at, a, p, at, a, q, at, b, q, at, b, p, cr, cg, cb, l, ob);
    } else if (ax === 1) {
      if (flip) dst.flatQuad(f, a, at, p, b, at, p, b, at, q, a, at, q, cr, cg, cb, l, ob);
      else dst.flatQuad(f, a, at, p, a, at, q, b, at, q, b, at, p, cr, cg, cb, l, ob);
    } else {
      if (flip) dst.flatQuad(f, a, p, at, b, p, at, b, q, at, a, q, at, cr, cg, cb, l, ob);
      else dst.flatQuad(f, a, p, at, a, q, at, b, q, at, b, p, at, cr, cg, cb, l, ob);
    }
  }

  private putQuad(ax: number, at: number, flip: boolean, a: number, p: number, b: number, q: number) {
    const P = this.P;
    if (ax === 0) {
      if (flip) {
        P[0] = at;
        P[1] = a;
        P[2] = p;
        P[3] = at;
        P[4] = b;
        P[5] = p;
        P[6] = at;
        P[7] = b;
        P[8] = q;
        P[9] = at;
        P[10] = a;
        P[11] = q;
      } else {
        P[0] = at;
        P[1] = a;
        P[2] = p;
        P[3] = at;
        P[4] = a;
        P[5] = q;
        P[6] = at;
        P[7] = b;
        P[8] = q;
        P[9] = at;
        P[10] = b;
        P[11] = p;
      }
    } else if (ax === 1) {
      if (flip) {
        P[0] = a;
        P[1] = at;
        P[2] = p;
        P[3] = b;
        P[4] = at;
        P[5] = p;
        P[6] = b;
        P[7] = at;
        P[8] = q;
        P[9] = a;
        P[10] = at;
        P[11] = q;
      } else {
        P[0] = a;
        P[1] = at;
        P[2] = p;
        P[3] = a;
        P[4] = at;
        P[5] = q;
        P[6] = b;
        P[7] = at;
        P[8] = q;
        P[9] = b;
        P[10] = at;
        P[11] = p;
      }
    } else {
      if (flip) {
        P[0] = a;
        P[1] = p;
        P[2] = at;
        P[3] = b;
        P[4] = p;
        P[5] = at;
        P[6] = b;
        P[7] = q;
        P[8] = at;
        P[9] = a;
        P[10] = q;
        P[11] = at;
      } else {
        P[0] = a;
        P[1] = p;
        P[2] = at;
        P[3] = a;
        P[4] = q;
        P[5] = at;
        P[6] = b;
        P[7] = q;
        P[8] = at;
        P[9] = b;
        P[10] = p;
        P[11] = at;
      }
    }
  }

  private hasLampNear(x0: number, z0: number, x1: number, z1: number): boolean {
    const lg = this.lGrid;
    let i0 = Math.floor((x0 + this.hw) / LAMP_CELL);
    let i1 = Math.floor((x1 + this.hw) / LAMP_CELL);
    let k0 = Math.floor((z0 + this.hd) / LAMP_CELL);
    let k1 = Math.floor((z1 + this.hd) / LAMP_CELL);
    if (i0 < 0) i0 = 0;
    if (i1 >= lg.nx) i1 = lg.nx - 1;
    if (k0 < 0) k0 = 0;
    if (k1 >= lg.nz) k1 = lg.nz - 1;
    const start = lg.start;
    const nx = lg.nx;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        if (start[c] !== start[c + 1]) return true;
      }
    }
    return false;
  }

  private walls(ax: number, at: number, a: number, p: number, b: number, q: number, not: number): Rect[] | null {
    const g = this.bGrid;
    const hw = g.hw;
    const hd = g.hd;
    const W = g.w;
    const D = g.d;
    const x0 = ax === 0 ? at : a;
    const x1 = ax === 0 ? at : b;
    const z0 = ax === 0 ? p : at;
    const z1 = ax === 0 ? q : at;
    const yLo = ax === 0 ? a : p;
    const yHi = ax === 0 ? b : q;
    let i0 = Math.floor(x0 + hw);
    let i1 = Math.floor(x1 + hw - 1e-6);
    let k0 = Math.floor(z0 + hd);
    let k1 = Math.floor(z1 + hd - 1e-6);
    if (i0 < 0) i0 = 0;
    if (i1 >= W) i1 = W - 1;
    if (k0 < 0) k0 = 0;
    if (k1 >= D) k1 = D - 1;
    const start = g.start;
    const cbox = g.cbox;
    const cid = g.cid;
    const cMax = g.cellMaxY;
    const cMin = g.cellMinY;
    const seen = this.wallSeenGen;
    const gen = ++this.wallGen;
    let out: Rect[] | null = null;
    for (let k = k0; k <= k1; k++) {
      const row = k * W;
      for (let i = i0; i <= i1; i++) {
        const cell = row + i;
        if (yLo >= cMax[cell] || yHi <= cMin[cell]) continue;
        for (let j = start[cell], e = start[cell + 1]; j < e; j++) {
          const id = cid[j];
          if (id === not || seen[id] === gen) continue;
          seen[id] = gen;
          const o = j * 6;
          if (ax === 0) {
            if (at <= cbox[o] || at >= cbox[o + 3]) continue;
            const c0 = a > cbox[o + 1] ? a : cbox[o + 1];
            const c2 = b < cbox[o + 4] ? b : cbox[o + 4];
            if (c2 - c0 <= 0.01) continue;
            const c1 = p > cbox[o + 2] ? p : cbox[o + 2];
            const c3 = q < cbox[o + 5] ? q : cbox[o + 5];
            if (c3 - c1 <= 0.01) continue;
            if (!out) out = [[c0, c1, c2, c3]];
            else out.push([c0, c1, c2, c3]);
          } else {
            if (at <= cbox[o + 2] || at >= cbox[o + 5]) continue;
            const c0 = a > cbox[o] ? a : cbox[o];
            const c2 = b < cbox[o + 3] ? b : cbox[o + 3];
            if (c2 - c0 <= 0.01) continue;
            const c1 = p > cbox[o + 1] ? p : cbox[o + 1];
            const c3 = q < cbox[o + 4] ? q : cbox[o + 4];
            if (c3 - c1 <= 0.01) continue;
            if (!out) out = [[c0, c1, c2, c3]];
            else out.push([c0, c1, c2, c3]);
          }
        }
      }
    }
    return out;
  }

  private lap(f: number, mx: number, my: number, mz: number, mask = 15) {
    const ax = f >> 1;
    const outOff = f % 2 ? -0.004 : 0.004;
    const P = this.P;
    const M3 = this.M3;
    const Q = this.Q;
    const singleProbe = this.textured;
    M3[0] = mx;
    M3[1] = my;
    M3[2] = mz;
    let bit = 1;
    for (let k = 0; k < 3; k++) {
      if (k !== ax) {
        for (let si = 0; si < 2; si++) {
          const sign = si ? 1 : -1;
          const check = mask & bit;
          bit <<= 1;
          if (!check) continue;
          const e0 = (P[k] - M3[k]) * sign;
          const e2 = (P[6 + k] - M3[k]) * sign;
          const edge = e0 > e2 ? e0 : e2;
          const at = M3[k] + edge * sign;
          const o = 3 - ax - k;
          const halfO = P[o] - M3[o];
          let goes = false;
          Q[k] = at + sign * 0.004;
          const probes = singleProbe || Math.abs(halfO) < 0.25 ? 1 : 3;
          for (let ui = 0; ui < probes; ui++) {
            const u = ui === 0 ? 0 : ui === 1 ? -0.9 : 0.9;
            Q[o] = M3[o] + halfO * u;
            Q[ax] = M3[ax] - outOff;
            if (!this.filled(Q[0], Q[1], Q[2], -1)) continue;
            Q[ax] = M3[ax] + outOff;
            if (!this.filled(Q[0], Q[1], Q[2], -1)) {
              goes = true;
              break;
            }
          }
          if (goes) {
            const target = at + sign * LAP;
            for (let i = 0; i < 4; i++) {
              if ((P[i * 3 + k] - M3[k]) * sign > 0) P[i * 3 + k] = target;
            }
          }
        }
      }
    }
  }

  emitQuad(dst: MeshOut, f: number, c: readonly number[], doLap: boolean, lapMask = 15) {
    const P = this.P;
    const L = this.L;
    const mx = (P[0] + P[6]) * 0.5;
    const my = (P[1] + P[7]) * 0.5;
    const mz = (P[2] + P[8]) * 0.5;
    if (doLap && !this.noLap && lapMask) this.lap(f, mx, my, mz, lapMask);
    const diag02 = Math.abs(bright(L[0]) - bright(L[2])) <= Math.abs(bright(L[1]) - bright(L[3]));
    dst.quadVerts(P, NX[f], NY[f], NZ[f], c, L, this.O, diag02);
  }

  private quad(f: number, c: readonly number[], flat: number | null, flatO = 0) {
    const P = this.P;
    const L = this.L;
    const O = this.O;
    const mx = (P[0] + P[6]) * 0.5;
    const my = (P[1] + P[7]) * 0.5;
    const mz = (P[2] + P[8]) * 0.5;
    if (flat !== null) {
      L[0] = L[1] = L[2] = L[3] = flat;
      O[0] = O[1] = O[2] = O[3] = flatO;
    } else if (this.textured) {
      const s01 = Math.abs(P[3] - P[0]) + Math.abs(P[4] - P[1]) + Math.abs(P[5] - P[2]);
      const s03 = Math.abs(P[9] - P[0]) + Math.abs(P[10] - P[1]) + Math.abs(P[11] - P[2]);
      if (s01 <= 1.05 && s03 <= 1.05) {
        const s = this.shade(mx, my, mz, f, mx, my, mz);
        const sd = this.sData;
        L[0] = L[1] = L[2] = L[3] = sd[s];
        O[0] = O[1] = O[2] = O[3] = sd[s + 1];
      } else if (s01 <= 0.65) {
        const sA = this.shade((P[0] + P[3]) * 0.5, (P[1] + P[4]) * 0.5, (P[2] + P[5]) * 0.5, f, mx, my, mz);
        const sB = this.shade((P[6] + P[9]) * 0.5, (P[7] + P[10]) * 0.5, (P[8] + P[11]) * 0.5, f, mx, my, mz);
        const sd = this.sData;
        L[0] = L[1] = sd[sA];
        O[0] = O[1] = sd[sA + 1];
        L[2] = L[3] = sd[sB];
        O[2] = O[3] = sd[sB + 1];
      } else if (s03 <= 0.65) {
        const sA = this.shade((P[0] + P[9]) * 0.5, (P[1] + P[10]) * 0.5, (P[2] + P[11]) * 0.5, f, mx, my, mz);
        const sB = this.shade((P[3] + P[6]) * 0.5, (P[4] + P[7]) * 0.5, (P[5] + P[8]) * 0.5, f, mx, my, mz);
        const sd = this.sData;
        L[0] = L[3] = sd[sA];
        O[0] = O[3] = sd[sA + 1];
        L[1] = L[2] = sd[sB];
        O[1] = O[2] = sd[sB + 1];
      } else {
        const s0 = this.shade(P[0], P[1], P[2], f, mx, my, mz);
        const s1 = this.shade(P[3], P[4], P[5], f, mx, my, mz);
        const s2 = this.shade(P[6], P[7], P[8], f, mx, my, mz);
        const s3 = this.shade(P[9], P[10], P[11], f, mx, my, mz);
        const sd = this.sData;
        L[0] = sd[s0];
        O[0] = sd[s0 + 1];
        L[1] = sd[s1];
        O[1] = sd[s1 + 1];
        L[2] = sd[s2];
        O[2] = sd[s2 + 1];
        L[3] = sd[s3];
        O[3] = sd[s3 + 1];
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const s = this.shade(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], f, mx, my, mz);
        L[i] = this.sData[s];
        O[i] = this.sData[s + 1];
      }
    }
    this.emitQuad(this.out, f, c, flat !== DAY);
  }

  face(
    f: number,
    at: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    c: readonly number[],
    flat: number | null,
    not: number,
    hide: boolean,
    seg = this.defaultSeg,
    flatO = 0,
  ) {
    const unsub = flat !== null && !hide;
    const nu = unsub ? 1 : Math.max(1, Math.ceil((u1 - u0) / seg - 0.01));
    const nv = unsub ? 1 : Math.max(1, Math.ceil((v1 - v0) / seg - 0.01));
    const ax = f >> 1;
    const pos = (f & 1) === 0;
    const flip = pos !== (ax === 1);
    const atE = at + (pos ? 0.012 : -0.012);
    if (nu === 1 && nv === 1) {
      if (hide && this.buriedRect(ax, atE, u0, v0, u1, v1, not)) return;
      const over = hide && ax !== 1 && not >= 0 ? this.walls(ax, atE, u0, v0, u1, v1, not) : null;
      if (over) {
        for (const r of cut([u0, v0, u1, v1], over)) {
          this.putQuad(ax, at, flip, r[0], r[1], r[2], r[3]);
          this.quad(f, c, flat, flatO);
        }
      } else {
        this.putQuad(ax, at, flip, u0, v0, u1, v1);
        this.quad(f, c, flat, flatO);
      }
      return;
    }
    const cells = nu * nv;
    const cols = nu + 1;
    const verts = cols * (nv + 1);
    if (this.gCell.length < cells) this.gCell = new Uint8Array(cells);
    if (this.gL.length < verts) {
      this.gL = new Uint32Array(verts);
      this.gO = new Uint32Array(verts);
      this.gDone = new Uint8Array(verts);
    }
    const gCell = this.gCell;
    const gL = this.gL;
    const gO = this.gO;
    const gDone = this.gDone;
    gCell.fill(0, 0, cells);
    gDone.fill(0, 0, verts);
    const du = (u1 - u0) / nu;
    const dv = (v1 - v0) / nv;
    let any = false;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = u0 + du * i;
        const b = u0 + du * (i + 1);
        const p = v0 + dv * j;
        const q = v0 + dv * (j + 1);
        if (hide && this.buriedRect(ax, atE, a, p, b, q, not)) continue;
        const over = hide && ax !== 1 && not >= 0 ? this.walls(ax, atE, a, p, b, q, not) : null;
        if (over) {
          for (const r of cut([a, p, b, q], over)) {
            this.putQuad(ax, at, flip, r[0], r[1], r[2], r[3]);
            this.quad(f, c, flat, flatO);
          }
          continue;
        }
        gCell[j * nu + i] = 1;
        any = true;
      }
    }
    if (!any) return;
    const fmu = (u0 + u1) * 0.5;
    const fmv = (v0 + v1) * 0.5;
    const fmx = ax === 0 ? at : fmu;
    const fmy = ax === 0 ? fmu : ax === 1 ? at : fmv;
    const fmz = ax === 2 ? at : fmv;
    const thinU = this.textured && nu === 1 && u1 - u0 <= 0.55;
    const thinV = this.textured && nv === 1 && v1 - v0 <= 0.55;
    const sampleVert = (i: number, j: number) => {
      const vi = j * cols + i;
      if (gDone[vi]) return;
      gDone[vi] = 1;
      if (flat !== null) {
        gL[vi] = flat;
        gO[vi] = flatO;
        return;
      }
      if (thinU && i === 1 && gDone[j * cols]) {
        gL[vi] = gL[j * cols];
        gO[vi] = gO[j * cols];
        return;
      }
      if (thinV && j === 1 && gDone[i]) {
        gL[vi] = gL[i];
        gO[vi] = gO[i];
        return;
      }
      const u = thinU ? fmu : u0 + du * i;
      const v = thinV ? fmv : v0 + dv * j;
      const x = ax === 0 ? at : u;
      const y = ax === 0 ? u : ax === 1 ? at : v;
      const z = ax === 2 ? at : v;
      const s = this.shade(x, y, z, f, fmx, fmy, fmz);
      gL[vi] = this.sData[s];
      gO[vi] = this.sData[s + 1];
    };
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (gCell[j * nu + i]) {
          sampleVert(i, j);
          sampleVert(i + 1, j);
          sampleVert(i, j + 1);
          sampleVert(i + 1, j + 1);
        }
      }
    }
    const tolL = this.tolL;
    const tolO = this.tolO;
    const canRect = (i0: number, j0: number, i1: number, j1: number) => {
      if (flat !== null) return true;
      const v00 = j0 * cols + i0;
      const v10 = j0 * cols + i1;
      const v11 = j1 * cols + i1;
      const v01 = j1 * cols + i0;
      const l00 = gL[v00];
      const l10 = gL[v10];
      const l11 = gL[v11];
      const l01 = gL[v01];
      const o00 = gO[v00];
      const o10 = gO[v10];
      const o11 = gO[v11];
      const o01 = gO[v01];
      const diag02 = Math.abs(bright(l00) - bright(l11)) <= Math.abs(bright(l10) - bright(l01));
      const wu = i1 - i0;
      const wv = j1 - j0;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if ((i === i0 || i === i1) && (j === j0 || j === j1)) continue;
          const vi = j * cols + i;
          const u = (i - i0) / wu;
          const v = (j - j0) / wv;
          if (!fitsPacked(l00, l10, l11, l01, diag02, u, v, gL[vi], 4, tolL)) return false;
          if (!fitsPacked(o00, o10, o11, o01, diag02, u, v, gO[vi], 3, tolO)) return false;
        }
      }
      return true;
    };
    const L = this.L;
    const O = this.O;
    for (let j0 = 0; j0 < nv; j0++) {
      for (let i0 = 0; i0 < nu; i0++) {
        if (!gCell[j0 * nu + i0]) continue;
        let i1 = i0 + 1;
        while (i1 < nu && gCell[j0 * nu + i1] && canRect(i0, j0, i1 + 1, j0 + 1)) i1++;
        let j1 = j0 + 1;
        outer: while (j1 < nv) {
          for (let i = i0; i < i1; i++) {
            if (!gCell[j1 * nu + i]) break outer;
          }
          if (!canRect(i0, j0, i1, j1 + 1)) break;
          j1++;
        }
        for (let j = j0; j < j1; j++) {
          for (let i = i0; i < i1; i++) gCell[j * nu + i] = 0;
        }
        const a = u0 + du * i0;
        const b = u0 + du * i1;
        const p = v0 + dv * j0;
        const q = v0 + dv * j1;
        const v00 = j0 * cols + i0;
        const v10 = j0 * cols + i1;
        const v11 = j1 * cols + i1;
        const v01 = j1 * cols + i0;
        this.putQuad(ax, at, flip, a, p, b, q);
        if (flip) {
          L[0] = gL[v00];
          L[1] = gL[v10];
          L[2] = gL[v11];
          L[3] = gL[v01];
          O[0] = gO[v00];
          O[1] = gO[v10];
          O[2] = gO[v11];
          O[3] = gO[v01];
        } else {
          L[0] = gL[v00];
          L[1] = gL[v01];
          L[2] = gL[v11];
          L[3] = gL[v10];
          O[0] = gO[v00];
          O[1] = gO[v01];
          O[2] = gO[v11];
          O[3] = gO[v10];
        }
        const lapMask = (i0 === 0 ? 1 : 0) | (i1 === nu ? 2 : 0) | (j0 === 0 ? 4 : 0) | (j1 === nv ? 8 : 0);
        this.emitQuad(this.out, f, c, flat !== DAY, lapMask);
      }
    }
  }

  private solidSide(
    i: number,
    f: number,
    at: number,
    u: number,
    v: number,
    endU: number,
    endV: number,
    c: readonly number[],
    flat: number | null,
    id: number,
    hide: boolean,
    flatO: number,
    seg: number,
  ) {
    const dst = this.out;
    if (i >= 0 && this.permanent[i] & (1 << f)) this.out = this.fixed;
    const holes = i >= 0 && this.hasShared[i] & (1 << f) ? this.shared.get(i * 6 + f) : undefined;
    if (!holes) {
      this.face(f, at, u, v, endU, endV, c, flat, id, hide, seg, flatO);
    } else {
      for (const r of cut([u, v, endU, endV], holes))
        this.face(f, at, r[0], r[1], r[2], r[3], c, flat, id, hide, seg, flatO);
    }
    this.out = dst;
  }

  solid(b: Box, i: number, flat: number | null, hide = true, skipBottom = false, flatO = 0) {
    const c = this.boxColor(b.c);
    const id = b.deco ? -1 : i;
    const big = b.x1 - b.x0 > 2.8 || b.y1 - b.y0 > 2.8 || b.z1 - b.z0 > 2.8;
    const seg = this.textured
      ? big && this.hasLampNear(b.x0, b.z0, b.x1, b.z1)
        ? 2.8
        : this.defaultSeg
      : this.defaultSeg;
    this.solidSide(i, 0, b.x1, b.y0, b.z0, b.y1, b.z1, c, flat, id, hide, flatO, seg);
    this.solidSide(i, 1, b.x0, b.y0, b.z0, b.y1, b.z1, c, flat, id, hide, flatO, seg);
    this.solidSide(i, 2, b.y1, b.x0, b.z0, b.x1, b.z1, c, flat, id, hide, flatO, seg);
    if (!skipBottom) this.solidSide(i, 3, b.y0, b.x0, b.z0, b.x1, b.z1, c, flat, id, hide, flatO, seg);
    this.solidSide(i, 4, b.z1, b.x0, b.y0, b.x1, b.y1, c, flat, id, hide, flatO, seg);
    this.solidSide(i, 5, b.z0, b.x0, b.y0, b.x1, b.y1, c, flat, id, hide, flatO, seg);
  }

  turned(b: Box) {
    const x0 = b.x0;
    const y0 = b.y0;
    const z0 = b.z0;
    const x1 = b.x1;
    const y1 = b.y1;
    const z1 = b.z1;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const dst = this.out;
    const from = dst.n;
    const flat = b.glow ? GLOW : b.axle && b.axle.kind !== 'wheel' && b.axle.lit ? this.rideLight : DAY;
    const skipBottom = this.textured && !b.axle && !b.rx && !b.rz && y0 <= groundAt(this.w, mx, mz) + 0.02;
    const c = this.boxColor(b.c);
    const cr = c[0] * 65535;
    const cg = c[1] * 65535;
    const cb = c[2] * 65535;
    // Direct flatQuad emission (turned boxes always have hide = false and unsub = true, so each face is 1 quad).
    dst.flatQuad(0, x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1, cr, cg, cb, flat, 0);
    dst.flatQuad(1, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, cr, cg, cb, flat, 0);
    dst.flatQuad(2, x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0, cr, cg, cb, flat, 0);
    if (!skipBottom) dst.flatQuad(3, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, cr, cg, cb, flat, 0);
    dst.flatQuad(4, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, cr, cg, cb, flat, 0);
    dst.flatQuad(5, x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0, cr, cg, cb, flat, 0);
    const cx = Math.cos(b.rx ?? 0);
    const sx = Math.sin(b.rx ?? 0);
    const cy = Math.cos(b.ry ?? 0);
    const sy = Math.sin(b.ry ?? 0);
    const cz = Math.cos(b.rz ?? 0);
    const sz = Math.sin(b.rz ?? 0);
    // Rotate the three basis vectors once for both vertices and normals.
    const rotate = (x: number, y: number, z: number) => {
      if (b.xFirst) [y, z] = [y * cx - z * sx, y * sx + z * cx];
      else [x, y] = [x * cz - y * sz, x * sz + y * cz];
      [x, z] = [x * cy + z * sy, z * cy - x * sy];
      if (b.xFirst) [x, y] = [x * cz - y * sz, x * sz + y * cz];
      else [y, z] = [y * cx - z * sx, y * sx + z * cx];
      return [x, y, z];
    };
    const [xx, xy, xz] = rotate(1, 0, 0);
    const [yx, yy, yz] = rotate(0, 1, 0);
    const [zx, zy, zz] = rotate(0, 0, 1);
    // The fixed edge of sloping cloth is its top before rotation.
    if (b.breeze && !b.axle) this.wind(b, dst, from);
    const pos = dst.pos;
    const nor = dst.nor;
    for (let i = from; i < dst.n; i++) {
      const p = i * 3;
      const o = i * 4;
      const x = pos[p] - mx;
      const y = pos[p + 1] - my;
      const z = pos[p + 2] - mz;
      pos[p] = xx * x + yx * y + zx * z + mx;
      pos[p + 1] = xy * x + yy * y + zy * z + my;
      pos[p + 2] = xz * x + yz * y + zz * z + mz;
      const nx = nor[o];
      const ny = nor[o + 1];
      const nz = nor[o + 2];
      nor[o] = xx * nx + yx * ny + zx * nz;
      nor[o + 1] = xy * nx + yy * ny + zy * nz;
      nor[o + 2] = xz * nx + yz * ny + zz * nz;
    }
  }

  /** Step 1 (textured): compute ground top colours and visible cell mask in slices of rows. */
  groundVisRows(k0: number, k1: number, capCache: Map<string, [readonly number[], number, number, number]>) {
    const { h, cap: caps } = this.w.terrain;
    const ground = this.w.backdrop.ground;
    const W = this.W;
    const hw = this.hw;
    const hd = this.hd;
    const waterY = this.waterY;
    const groundData = this.groundData!;
    const vis = this.vis;
    const topColors = this.topColors;
    const bMax = this.bGrid.cellMaxY;
    const dMax = this.dGrid.maxY;
    for (let k = k0; k < k1; k++) {
      const z = k - hd;
      const row = k * W;
      for (let i = 0; i < W; i++) {
        const c = row + i;
        const y = h[c];
        const x = i - hw;
        const capStr = caps[c];
        let entry = capCache.get(capStr);
        if (!entry) {
          const tc = groundColour(capStr, ground);
          capCache.set(capStr, (entry = [tc, srgb(tc[0]), srgb(tc[1]), srgb(tc[2])]));
        }
        topColors[c] = entry[0];
        const o4 = c * 4;
        groundData[o4] = entry[1];
        groundData[o4 + 1] = entry[2];
        groundData[o4 + 2] = entry[3];
        groundData[o4 + 3] = 255;
        if (y < waterY[c] - 0.01) continue;
        const yt = y + 0.012;
        if ((bMax[c] > yt || dMax[c] > yt) && this.buriedRect(1, yt, x, z, x + 1, z + 1, -1)) continue;
        vis[c] = 1;
      }
    }
  }

  /** Zero-allocation terrain cliff band emitter along one line (x-column for f 0/1, z-row for f 4/5). */
  private emitWallLine(f: number, at: number, fixedIdx: number, len: number, wSeg: number) {
    const { h, soil, turf } = this.w.terrain;
    const W = this.W;
    const D = this.D;
    const hw = this.hw;
    const hd = this.hd;
    const waterY = this.waterY;
    const topColors = this.topColors;
    const bMax = this.bGrid.cellMaxY;
    const dMax = this.dGrid.maxY;
    const isX = f < 2;
    const borderO =
      f === 0 ? fixedIdx === W - 1 : f === 1 ? fixedIdx === 0 : f === 4 ? fixedIdx === D - 1 : fixedIdx === 0;
    const bxFixed = f === 0 ? fixedIdx - hw + 1.5 : f === 1 ? fixedIdx - hw - 0.5 : 0;
    const bzFixed = f === 4 ? fixedIdx - hd + 1.5 : f === 5 ? fixedIdx - hd - 0.5 : 0;
    const uOff = isX ? hd : hw;
    // Active run state for each of the 3 bands (0: cap, 1: turf, 2: soil) — zero object allocations.
    let ca0 = 0;
    let cb0 = 0;
    let cu0 = -1;
    let cu1 = -1;
    let cBox = false;
    let cCol: readonly number[] | null = null;
    let ta0 = 0;
    let tb0 = 0;
    let tu0 = -1;
    let tu1 = -1;
    let tBox = false;
    let tKey = '';
    let tCol: readonly number[] | null = null;
    let sa0 = 0;
    let sb0 = 0;
    let su0 = -1;
    let su1 = -1;
    let sBox = false;
    let sKey = '';
    let sCol: readonly number[] | null = null;
    const flushCap = () => {
      if (cu0 < 0) return;
      const prev = this.noLap;
      if (this.textured) this.noLap = true;
      if (isX) this.face(f, at, ca0, cu0 - uOff, cb0, cu1 - uOff, cCol!, null, -1, cBox, wSeg);
      else this.face(f, at, cu0 - uOff, ca0, cu1 - uOff, cb0, cCol!, null, -1, cBox, wSeg);
      this.noLap = prev;
      cu0 = -1;
    };
    const flushTurf = () => {
      if (tu0 < 0) return;
      const prev = this.noLap;
      if (this.textured) this.noLap = true;
      if (isX) this.face(f, at, ta0, tu0 - uOff, tb0, tu1 - uOff, tCol!, null, -1, tBox, wSeg);
      else this.face(f, at, tu0 - uOff, ta0, tu1 - uOff, tb0, tCol!, null, -1, tBox, wSeg);
      this.noLap = prev;
      tu0 = -1;
    };
    const flushSoil = () => {
      if (su0 < 0) return;
      if (isX) this.face(f, at, sa0, su0 - uOff, sb0, su1 - uOff, sCol!, null, -1, sBox, wSeg);
      else this.face(f, at, su0 - uOff, sa0, su1 - uOff, sb0, sCol!, null, -1, sBox, wSeg);
      su0 = -1;
    };
    for (let idx = 0; idx < len; idx++) {
      const c = isX ? idx * W + fixedIdx : fixedIdx * W + idx;
      const y = h[c];
      let rawLow: number;
      let wy = -1e9;
      let oBoxMax = -1e9;
      if (borderO && this.outToSea(y)) rawLow = y;
      else if (borderO) {
        rawLow = isX ? this.beyond(bxFixed, idx - hd + 0.5) : this.beyond(idx - hw + 0.5, bzFixed);
        oBoxMax = 1e9;
      } else {
        const o = f === 0 ? c + 1 : f === 1 ? c - 1 : f === 4 ? c + W : c - W;
        rawLow = h[o];
        wy = waterY[o];
        oBoxMax = bMax[o] > dMax[o] ? bMax[o] : dMax[o];
      }
      if (rawLow >= y) {
        flushCap();
        flushTurf();
        flushSoil();
        continue;
      }
      const low = wy > -1e8 ? (rawLow > wy - 0.05 ? rawLow : wy - 0.05) : rawLow;
      if (low >= y - 1e-4) {
        flushCap();
        flushTurf();
        flushSoil();
        continue;
      }
      const green = turf?.[c];
      const cap = this.outToSea(y) ? SAND : CAP;
      // Band 0: cap
      const a0 = low > y - cap ? low : y - cap;
      if (y - a0 > 1e-4) {
        const col = topColors[c];
        const hb0 = oBoxMax > a0;
        if (
          cu0 >= 0 &&
          cu1 === idx &&
          ca0 === a0 &&
          cb0 === y &&
          Math.abs(col[0] - cCol![0]) <= 0.018 &&
          Math.abs(col[1] - cCol![1]) <= 0.018 &&
          Math.abs(col[2] - cCol![2]) <= 0.018
        ) {
          cu1 = idx + 1;
          if (hb0) cBox = true;
        } else {
          flushCap();
          ca0 = a0;
          cb0 = y;
          cu0 = idx;
          cu1 = idx + 1;
          cCol = col;
          cBox = hb0;
        }
      } else {
        flushCap();
      }
      // Band 1: turf
      if (green) {
        const a1 = low > y - TURF ? low : y - TURF;
        const b1 = low > y - cap ? low : y - cap;
        if (b1 - a1 > 1e-4) {
          const hb1 = oBoxMax > a1;
          if (tu0 >= 0 && tu1 === idx && ta0 === a1 && tb0 === b1 && tKey === green) {
            tu1 = idx + 1;
            if (hb1) tBox = true;
          } else {
            flushTurf();
            ta0 = a1;
            tb0 = b1;
            tu0 = idx;
            tu1 = idx + 1;
            tKey = green;
            tCol = this.rgbCached(green);
            tBox = hb1;
          }
        } else {
          flushTurf();
        }
      } else {
        flushTurf();
      }
      // Band 2: soil
      const a2 = low > this.floor ? low : this.floor;
      const b2 = low > y - Math.max(cap, green ? TURF : CAP) ? low : y - Math.max(cap, green ? TURF : CAP);
      if (b2 - a2 > 1e-4) {
        const sk = soil[c];
        const hb2 = oBoxMax > a2;
        if (su0 >= 0 && su1 === idx && sa0 === a2 && sb0 === b2 && sKey === sk) {
          su1 = idx + 1;
          if (hb2) sBox = true;
        } else {
          flushSoil();
          sa0 = a2;
          sb0 = b2;
          su0 = idx;
          su1 = idx + 1;
          sKey = sk;
          sCol = this.rgbCached(sk);
          sBox = hb2;
        }
      } else {
        flushSoil();
      }
    }
    flushCap();
    flushTurf();
    flushSoil();
  }

  emitTerrainWalls() {
    const { h, soil } = this.w.terrain;
    const W = this.W;
    const D = this.D;
    const hw = this.hw;
    const hd = this.hd;
    const wSeg = this.textured ? 8.0 : 1.4;
    for (let i = 0; i < W; i++) {
      const x = i - hw;
      this.emitWallLine(0, x + 1, i, D, wSeg);
      this.emitWallLine(1, x, i, D, wSeg);
    }
    for (let k = 0; k < D; k++) {
      const z = k - hd;
      this.emitWallLine(4, z + 1, k, W, wSeg);
      this.emitWallLine(5, z, k, W, wSeg);
    }
    for (let k = 0; k < D; k++) {
      const z = k - hd;
      for (const i of [0, W - 1]) {
        const c = k * W + i;
        const y = h[c];
        const x = i - hw;
        if (this.outToSea(y)) continue;
        let top = 0;
        if (!i && (top = this.beyond(x - 0.5, z + 0.5)) > y)
          this.face(0, x, y, z, top, z + 1, this.rgbCached(soil[c]), null, -1, false, 1.1);
        if (i === W - 1 && (top = this.beyond(x + 1.5, z + 0.5)) > y)
          this.face(1, x + 1, y, z, top, z + 1, this.rgbCached(soil[c]), null, -1, false, 1.1);
      }
    }
    for (let i = 0; i < W; i++) {
      const x = i - hw;
      for (const k of [0, D - 1]) {
        const c = k * W + i;
        const y = h[c];
        const z = k - hd;
        if (this.outToSea(y)) continue;
        let top = 0;
        if (!k && (top = this.beyond(x + 0.5, z - 0.5)) > y)
          this.face(4, z, x, y, x + 1, top, this.rgbCached(soil[c]), null, -1, false, 1.1);
        if (k === D - 1 && (top = this.beyond(x + 0.5, z + 1.5)) > y)
          this.face(5, z + 1, x, y, x + 1, top, this.rgbCached(soil[c]), null, -1, false, 1.1);
      }
    }
  }

  prepareOpenGround() {
    const W = this.W;
    const D = this.D;
    const hw = this.hw;
    const hd = this.hd;
    const vCols = W + 1;
    const h = this.w.terrain.h;
    const vis = this.vis;
    const cMax = this.bGrid.cellMaxY;
    const isOpenMask = this.isOpenMask;
    const openClear = this.openClear;
    const openY = this.openY;
    for (let gk = 1; gk < D; gk++) {
      const row0 = (gk - 1) * W;
      const row1 = gk * W;
      const vRow = gk * vCols;
      const pz = gk - hd;
      for (let gi = 1; gi < W; gi++) {
        const c00 = row0 + gi - 1;
        const c10 = c00 + 1;
        const c01 = row1 + gi - 1;
        const c11 = c01 + 1;
        if (!vis[c00] || !vis[c10] || !vis[c01] || !vis[c11]) continue;
        const y = h[c00];
        if (h[c10] !== y || h[c01] !== y || h[c11] !== y) continue;
        const px = gi - hw;
        if (this.inSolid(px, y + 0.03, pz)) continue;
        const vi = vRow + gi;
        isOpenMask[vi] = 1;
        openY[vi] = y;
        if (cMax[c00] <= y && cMax[c10] <= y && cMax[c01] <= y && cMax[c11] <= y) openClear[vi] = 1;
      }
    }
  }

  sampleOpenGroundRows(gk0: number, gk1: number) {
    const W = this.W;
    const hw = this.hw;
    const hd = this.hd;
    const vCols = W + 1;
    const isOpenMask = this.isOpenMask;
    const openClear = this.openClear;
    const openY = this.openY;
    const openV = this.openV;
    for (let gk = gk0; gk < gk1; gk++) {
      const vRow = gk * vCols;
      const pz = gk - hd;
      const evenK = (gk & 1) === 0;
      for (let gi = 1; gi < W; gi++) {
        const vi = vRow + gi;
        if (!isOpenMask[vi]) continue;
        const evenI = (gi & 1) === 0;
        let canInterp = false;
        if ((!evenI || !evenK) && openClear[vi]) {
          const y = openY[vi];
          if (!evenI && evenK) {
            canInterp =
              isOpenMask[vi - 1] === 1 &&
              isOpenMask[vi + 1] === 1 &&
              openClear[vi - 1] === 1 &&
              openClear[vi + 1] === 1 &&
              openY[vi - 1] === y &&
              openY[vi + 1] === y;
          } else if (evenI && !evenK) {
            canInterp =
              isOpenMask[vi - vCols] === 1 &&
              isOpenMask[vi + vCols] === 1 &&
              openClear[vi - vCols] === 1 &&
              openClear[vi + vCols] === 1 &&
              openY[vi - vCols] === y &&
              openY[vi + vCols] === y;
          } else {
            canInterp =
              isOpenMask[vi - vCols - 1] === 1 &&
              isOpenMask[vi - vCols + 1] === 1 &&
              isOpenMask[vi + vCols - 1] === 1 &&
              isOpenMask[vi + vCols + 1] === 1 &&
              openClear[vi - vCols - 1] === 1 &&
              openClear[vi - vCols + 1] === 1 &&
              openClear[vi + vCols - 1] === 1 &&
              openClear[vi + vCols + 1] === 1 &&
              openY[vi - vCols - 1] === y &&
              openY[vi - vCols + 1] === y &&
              openY[vi + vCols - 1] === y &&
              openY[vi + vCols + 1] === y;
          }
        }
        if (!canInterp) {
          const px = gi - hw;
          const y = openY[vi];
          openV[vi] = this.shade(px, y, pz, 2, px, y, pz);
        }
      }
    }
  }

  finishOpenGrid() {
    const W = this.W;
    const D = this.D;
    const vCols = W + 1;
    const isOpenMask = this.isOpenMask;
    const openV = this.openV;
    for (let gk = 1; gk < D; gk++) {
      const vRow = gk * vCols;
      const evenK = (gk & 1) === 0;
      for (let gi = 1; gi < W; gi++) {
        const vi = vRow + gi;
        if (!isOpenMask[vi] || openV[vi] >= 0) continue;
        const evenI = (gi & 1) === 0;
        const sd = this.sData;
        let l: number, o: number;
        if (!evenI && evenK) {
          const s0 = openV[vi - 1];
          const s1 = openV[vi + 1];
          l = avg2Packed(sd[s0], sd[s1]);
          o = avg2Packed(sd[s0 + 1], sd[s1 + 1]);
        } else if (evenI && !evenK) {
          const s0 = openV[vi - vCols];
          const s1 = openV[vi + vCols];
          l = avg2Packed(sd[s0], sd[s1]);
          o = avg2Packed(sd[s0 + 1], sd[s1 + 1]);
        } else {
          const s0 = openV[vi - vCols - 1];
          const s1 = openV[vi - vCols + 1];
          const s2 = openV[vi + vCols - 1];
          const s3 = openV[vi + vCols + 1];
          l = avg4Packed(sd[s0], sd[s1], sd[s2], sd[s3]);
          o = avg4Packed(sd[s0 + 1], sd[s1 + 1], sd[s2 + 1], sd[s3 + 1]);
        }
        openV[vi] = this.pushShade(l, o);
      }
    }
  }

  finishCornerRows(k0: number, k1: number) {
    const W = this.W;
    const hw = this.hw;
    const hd = this.hd;
    const vCols = W + 1;
    const vis = this.vis;
    const h = this.w.terrain.h;
    const openV = this.openV;
    const tL = this.tL;
    const tO = this.tO;
    for (let k = k0; k < k1; k++) {
      const z = k - hd;
      const mz = z + 0.5;
      const row = k * W;
      const vRow0 = k * vCols;
      const vRow1 = (k + 1) * vCols;
      for (let i = 0; i < W; i++) {
        const c = row + i;
        if (!vis[c]) continue;
        const y = h[c];
        const x = i - hw;
        const mx = x + 0.5;
        const o4 = c * 4;
        let s0 = openV[vRow0 + i];
        if (s0 < 0) s0 = this.shade(x, y, z, 2, mx, y, mz);
        let s1 = openV[vRow0 + i + 1];
        if (s1 < 0) s1 = this.shade(x + 1, y, z, 2, mx, y, mz);
        let s2 = openV[vRow1 + i];
        if (s2 < 0) s2 = this.shade(x, y, z + 1, 2, mx, y, mz);
        let s3 = openV[vRow1 + i + 1];
        if (s3 < 0) s3 = this.shade(x + 1, y, z + 1, 2, mx, y, mz);
        const sd = this.sData;
        tL[o4] = sd[s0];
        tO[o4] = sd[s0 + 1];
        tL[o4 + 1] = sd[s1];
        tO[o4 + 1] = sd[s1 + 1];
        tL[o4 + 2] = sd[s2];
        tO[o4 + 2] = sd[s2 + 1];
        tL[o4 + 3] = sd[s3];
        tO[o4 + 3] = sd[s3 + 1];
      }
    }
  }

  emitTexturedGround() {
    const W = this.W;
    const D = this.D;
    const hw = this.hw;
    const hd = this.hd;
    const vCols = W + 1;
    const vCount = vCols * (D + 1);
    const h = this.w.terrain.h;
    const vis = this.vis;
    const openV = this.openV;
    const sd = this.sData;
    const tL = this.tL;
    const tO = this.tO;
    const lightData = this.lightData!;
    const bounceData = this.bounceData!;
    const gOut = this.gOut!;
    const topColors = this.topColors;
    const vPackL = new Uint32Array(vCount);
    const vPackO = new Uint32Array(vCount);
    const nbrL = [0, 0, 0, 0];
    const nbrO = [0, 0, 0, 0];
    const nbrY = [0, 0, 0, 0];
    for (let gk = 0; gk <= D; gk++) {
      for (let gi = 0; gi <= W; gi++) {
        const vi = gk * vCols + gi;
        const sOpen = openV[vi];
        let pl = 0;
        let po = 0;
        if (sOpen >= 0) {
          pl = sd[sOpen];
          po = sd[sOpen + 1];
        } else {
          let cnt = 0;
          for (let dj = 0; dj < 2; dj++) {
            for (let di = 0; di < 2; di++) {
              const ci = gi - di;
              const ck = gk - dj;
              if (ci < 0 || ck < 0 || ci >= W || ck >= D) continue;
              const cell = ck * W + ci;
              if (!vis[cell]) continue;
              const corner = dj * 2 + di;
              nbrL[cnt] = tL[cell * 4 + corner];
              nbrO[cnt] = tO[cell * 4 + corner];
              nbrY[cnt] = h[cell];
              cnt++;
            }
          }
          if (cnt > 0) {
            let bestIdx = 0;
            let bestFreq = 0;
            for (let a = 0; a < cnt; a++) {
              let freq = 0;
              for (let b = 0; b < cnt; b++) {
                if (nbrY[b] === nbrY[a]) freq++;
              }
              if (freq > bestFreq || (freq === bestFreq && nbrY[a] > nbrY[bestIdx])) {
                bestFreq = freq;
                bestIdx = a;
              }
            }
            const targetY = nbrY[bestIdx];
            let lr = 0;
            let lg = 0;
            let lb = 0;
            let la = 0;
            let or = 0;
            let og = 0;
            let ob = 0;
            let n = 0;
            for (let a = 0; a < cnt; a++) {
              if (nbrY[a] === targetY) {
                const L0 = nbrL[a];
                const O0 = nbrO[a];
                lr += L0 & 255;
                lg += (L0 >> 8) & 255;
                lb += (L0 >> 16) & 255;
                la += L0 >>> 24;
                or += O0 & 255;
                og += (O0 >> 8) & 255;
                ob += (O0 >> 16) & 255;
                n++;
              }
            }
            pl =
              (Math.round(lr / n) |
                (Math.round(lg / n) << 8) |
                (Math.round(lb / n) << 16) |
                (Math.round(la / n) << 24)) >>>
              0;
            po = (Math.round(or / n) | (Math.round(og / n) << 8) | (Math.round(ob / n) << 16)) >>> 0;
          }
        }
        vPackL[vi] = pl;
        vPackO[vi] = po;
        const o4 = vi * 4;
        lightData[o4] = pl & 255;
        lightData[o4 + 1] = (pl >> 8) & 255;
        lightData[o4 + 2] = (pl >> 16) & 255;
        lightData[o4 + 3] = pl >>> 24;
        bounceData[o4] = po & 255;
        bounceData[o4 + 1] = (po >> 8) & 255;
        bounceData[o4 + 2] = (po >> 16) & 255;
        bounceData[o4 + 3] = 255;
      }
    }
    const smooth = new Uint8Array(W * D);
    for (let k = 0; k < D; k++) {
      const row = k * W;
      const vRow0 = k * vCols;
      const vRow1 = vRow0 + vCols;
      for (let i = 0; i < W; i++) {
        const c = row + i;
        if (!vis[c]) continue;
        const o4 = c * 4;
        const v0 = vRow0 + i;
        const v1 = v0 + 1;
        const v2 = vRow1 + i;
        const v3 = v2 + 1;
        if (
          tL[o4] === vPackL[v0] &&
          tL[o4 + 1] === vPackL[v1] &&
          tL[o4 + 2] === vPackL[v2] &&
          tL[o4 + 3] === vPackL[v3] &&
          tO[o4] === vPackO[v0] &&
          tO[o4 + 1] === vPackO[v1] &&
          tO[o4 + 2] === vPackO[v2] &&
          tO[o4 + 3] === vPackO[v3]
        ) {
          smooth[c] = 1;
          vis[c] = 0;
          continue;
        }
        let ok = true;
        for (let cj = 0; cj < 2 && ok; cj++) {
          for (let ci = 0; ci < 2 && ok; ci++) {
            const vi = (k + cj) * vCols + (i + ci);
            const corner = cj * 2 + ci;
            const la = tL[o4 + corner];
            const lb = vPackL[vi];
            if (
              la !== lb &&
              (Math.abs((la & 255) - (lb & 255)) > 10 ||
                Math.abs(((la >> 8) & 255) - ((lb >> 8) & 255)) > 10 ||
                Math.abs(((la >> 16) & 255) - ((lb >> 16) & 255)) > 10 ||
                Math.abs((la >>> 24) - (lb >>> 24)) > 10)
            ) {
              ok = false;
              break;
            }
            const oa = tO[o4 + corner];
            const ob = vPackO[vi];
            if (
              oa !== ob &&
              (Math.abs((oa & 255) - (ob & 255)) > 14 ||
                Math.abs(((oa >> 8) & 255) - ((ob >> 8) & 255)) > 14 ||
                Math.abs(((oa >> 16) & 255) - ((ob >> 16) & 255)) > 14)
            )
              ok = false;
          }
        }
        if (ok) {
          smooth[c] = 1;
          vis[c] = 0;
        }
      }
    }
    const P = this.P;
    const L = this.L;
    const O = this.O;
    const MAX_SPAN = 32;
    for (let k0 = 0; k0 < D; k0++) {
      for (let i0 = 0; i0 < W; i0++) {
        const c0 = k0 * W + i0;
        if (!smooth[c0]) continue;
        const y = h[c0];
        let i1 = i0 + 1;
        while (i1 < W && i1 - i0 < MAX_SPAN && smooth[k0 * W + i1] && h[k0 * W + i1] === y) i1++;
        let k1 = k0 + 1;
        outerS: while (k1 < D && k1 - k0 < MAX_SPAN) {
          for (let i = i0; i < i1; i++) {
            if (!smooth[k1 * W + i] || h[k1 * W + i] !== y) break outerS;
          }
          k1++;
        }
        for (let k = k0; k < k1; k++) {
          for (let i = i0; i < i1; i++) smooth[k * W + i] = 0;
        }
        const x0 = i0 - hw;
        const x1 = i1 - hw;
        const z0 = k0 - hd;
        const z1 = k1 - hd;
        P[0] = x0;
        P[1] = y;
        P[2] = z0;
        P[3] = x0;
        P[4] = y;
        P[5] = z1;
        P[6] = x1;
        P[7] = y;
        P[8] = z1;
        P[9] = x1;
        P[10] = y;
        P[11] = z0;
        L[0] = L[1] = L[2] = L[3] = DAY;
        O[0] = O[1] = O[2] = O[3] = 0;
        this.emitQuad(gOut, 2, WHITE, true);
      }
    }
    const colCloseTop = (a: readonly number[], b: readonly number[]) =>
      Math.abs(a[0] - b[0]) <= 0.015 && Math.abs(a[1] - b[1]) <= 0.015 && Math.abs(a[2] - b[2]) <= 0.015;
    const tolL = this.tolL;
    const tolO = this.tolO;
    const canBorder = (i0: number, k0: number, i1: number, k1: number) => {
      const c00 = k0 * W + i0;
      const c10 = k0 * W + (i1 - 1);
      const c01 = (k1 - 1) * W + i0;
      const c11 = (k1 - 1) * W + (i1 - 1);
      const l00 = tL[c00 * 4];
      const l10 = tL[c10 * 4 + 1];
      const l01 = tL[c01 * 4 + 2];
      const l11 = tL[c11 * 4 + 3];
      const o00 = tO[c00 * 4];
      const o10 = tO[c10 * 4 + 1];
      const o01 = tO[c01 * 4 + 2];
      const o11 = tO[c11 * 4 + 3];
      const diag02 = Math.abs(bright(l00) - bright(l11)) <= Math.abs(bright(l10) - bright(l01));
      const wu = i1 - i0;
      const wk = k1 - k0;
      for (let k = k0; k < k1; k++) {
        for (let i = i0; i < i1; i++) {
          const o4 = (k * W + i) * 4;
          for (let cj = 0; cj < 2; cj++) {
            for (let ci = 0; ci < 2; ci++) {
              const u = (i - i0 + ci) / wu;
              const v = (k - k0 + cj) / wk;
              const corner = cj * 2 + ci;
              if (!fitsPacked(l00, l10, l11, l01, diag02, u, v, tL[o4 + corner], 4, tolL)) return false;
              if (!fitsPacked(o00, o10, o11, o01, diag02, u, v, tO[o4 + corner], 3, tolO)) return false;
            }
          }
        }
      }
      return true;
    };
    for (let k0 = 0; k0 < D; k0++) {
      for (let i0 = 0; i0 < W; i0++) {
        const c0 = k0 * W + i0;
        if (!vis[c0]) continue;
        const y = h[c0];
        const col0 = topColors[c0];
        let i1 = i0 + 1;
        while (
          i1 < W &&
          i1 - i0 < 16 &&
          vis[k0 * W + i1] &&
          h[k0 * W + i1] === y &&
          colCloseTop(topColors[k0 * W + i1], col0) &&
          canBorder(i0, k0, i1 + 1, k0 + 1)
        )
          i1++;
        let k1 = k0 + 1;
        outerB: while (k1 < D && k1 - k0 < 16) {
          for (let i = i0; i < i1; i++) {
            if (!vis[k1 * W + i] || h[k1 * W + i] !== y || !colCloseTop(topColors[k1 * W + i], col0)) break outerB;
          }
          if (!canBorder(i0, k0, i1, k1 + 1)) break;
          k1++;
        }
        for (let k = k0; k < k1; k++) {
          for (let i = i0; i < i1; i++) vis[k * W + i] = 0;
        }
        const x0 = i0 - hw;
        const x1 = i1 - hw;
        const z0 = k0 - hd;
        const z1 = k1 - hd;
        const c00 = k0 * W + i0;
        const c10 = k0 * W + (i1 - 1);
        const c01 = (k1 - 1) * W + i0;
        const c11 = (k1 - 1) * W + (i1 - 1);
        P[0] = x0;
        P[1] = y;
        P[2] = z0;
        P[3] = x0;
        P[4] = y;
        P[5] = z1;
        P[6] = x1;
        P[7] = y;
        P[8] = z1;
        P[9] = x1;
        P[10] = y;
        P[11] = z0;
        L[0] = tL[c00 * 4];
        L[1] = tL[c01 * 4 + 2];
        L[2] = tL[c11 * 4 + 3];
        L[3] = tL[c10 * 4 + 1];
        O[0] = tO[c00 * 4];
        O[1] = tO[c01 * 4 + 2];
        O[2] = tO[c11 * 4 + 3];
        O[3] = tO[c10 * 4 + 1];
        this.emitQuad(this.out, 2, col0, true);
        if (this.w.undergrowth) {
          for (let i = this.out.n - 4; i < this.out.n; i++) this.out.nor[i * 4 + 3] = EARTH << 4;
        }
      }
    }
  }

  bakeBoxRange(startIdx: number, endIdx: number) {
    const boxes = this.w.boxes;
    const fixed = this.fixed;
    const nearOut = this.nearOut;
    const midOut = this.midOut;
    const wheels = this.wheels;
    const defaultSeg = this.defaultSeg;
    for (let i = startIdx; i < endIdx; i++) {
      const b = boxes[i];
      if (b.axle) {
        let wheel = wheels.get(b.axle);
        if (!wheel) wheels.set(b.axle, (wheel = new MeshOut(512)));
        this.out = wheel;
        this.turned(b);
        this.out = fixed;
      } else if (!b.hide) {
        let tinyProp = false;
        const detail = this.detail[i];
        if (nearOut && midOut && detail) {
          this.out = detail === 2 ? nearOut : midOut;
          const max = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
          tinyProp = !b.glow && max <= (detail === 2 ? 2.4 : 1.6);
          this.noLap = detail === 2 || tinyProp;
        }
        const start = this.out.n;
        const fixedStart = fixed.n;
        if (b.rx || b.ry || b.rz) {
          this.turned(b);
        } else if (b.glow) {
          if (b.deco && b.x1 - b.x0 <= defaultSeg && b.y1 - b.y0 <= defaultSeg && b.z1 - b.z0 <= defaultSeg) {
            this.emitFlatBox(this.out, b, i, GLOW, 0, !this.noLap);
          } else {
            this.solid(b, i, GLOW);
          }
        } else if (tinyProp) {
          const s = this.shadeProp(b);
          const sd = this.sData;
          this.emitFlatBox(this.out, b, i, sd[s], sd[s + 1], !this.noLap);
        } else {
          this.solid(b, i, null);
        }
        this.finishBox(b, this.out, start);
        if (this.out !== fixed && fixed.n > fixedStart) this.finishBox(b, fixed, fixedStart);
        this.out = fixed;
        this.noLap = false;
      }
    }
  }

  private finishBox(b: Box, dst: MeshOut, start: number) {
    markFinish(b, dst.pos, dst.nor, start, dst.n);
    if (b.top) this.cover(b.top, dst, start);
    if (b.breeze && !(b.rx || b.ry || b.rz)) this.wind(b, dst, start);
  }

  /** Snow, or whatever else lies on what looks up at the sky. */
  private cover(top: string, dst: MeshOut, start: number) {
    const c = this.boxColor(top);
    for (let v = start; v < dst.n; v++) {
      if (dst.nor[v * 4 + 1] > 60) {
        for (let i = 0; i < 3; i++) dst.col[v * 4 + i] = c[i] * 65535;
      }
    }
  }

  private wind(b: Box, dst: MeshOut, start: number) {
    const sway = b.breeze;
    if (!sway) return;
    if (typeof sway === 'number') {
      for (let v = start; v < dst.n; v++) dst.col[v * 4 + 3] = (1 - sway) * 65535;
    } else {
      const [bottom, top] = sway;
      for (let v = start; v < dst.n; v++) {
        const t = Math.max(0, Math.min(1, (dst.pos[v * 3 + 1] - b.y0) / (b.y1 - b.y0)));
        dst.col[v * 4 + 3] = (1 - (bottom + (top - bottom) * t)) * 65535;
      }
    }
  }
}

/**
 * Only what moves and the country beyond, for a look that draws and lights all the rest by itself (style.ts). They come
 * out just as they otherwise would.
 */
function* bareBake(w: World): Generator<number, Scene> {
  const bk = new Baker(indexWorld({ ...w, boxes: w.boxes.filter(b => b.axle) }), true);
  const n = bk.w.boxes.length;
  yield 0.2;
  for (let i = 0; i < n; i += 128) {
    bk.bakeBoxRange(i, Math.min(n, i + 128));
    yield 0.2 + ((i + 128) / n) * 0.3;
  }
  const vista = vistaOf(w, Math.max(bk.W, bk.D) * 0.5 + 32);
  let far = vista.next();
  while (!far.done) {
    yield 0.5 + far.value * 0.5;
    far = vista.next();
  }
  return {
    ...bk.out.done(),
    wheels: Array.from(bk.wheels, ([pivot, mesh]) => ({ ...mesh.done(), motion: pivot })),
    vista: far.value,
  };
}
/**
 * `bare` leaves out all that stands still and its light. Yields how far along it is, 0 to 1, as often as it can. With
 * `texturedGround`, flat ground tops are merged into `ground` and coloured from a 1 m texture.
 */
export function* bake(w: World, texturedGround = false, bare = false): Generator<number, Scene> {
  if (bare) return yield* bareBake(w);
  const bk = new Baker(w, texturedGround);
  const { W, D, hw, hd } = bk;
  yield 0.01;
  if (texturedGround) {
    const capCache = new Map<string, [readonly number[], number, number, number]>();
    for (let k = 0; k < D; k += 32) {
      bk.groundVisRows(k, Math.min(D, k + 32), capCache);
      yield 0.01 + Math.min(0.04, ((k + 32) / D) * 0.04);
    }
    bk.emitTerrainWalls();
    yield 0.15;
    bk.prepareOpenGround();
    for (let gk = 1; gk < D; gk += 32) {
      bk.sampleOpenGroundRows(gk, Math.min(D, gk + 32));
      yield 0.15 + Math.min(1, (gk + 32) / D) * 0.1;
    }
    bk.finishOpenGrid();
    for (let k = 0; k < D; k += 32) {
      bk.finishCornerRows(k, Math.min(D, k + 32));
      yield 0.25 + Math.min(1, (k + 32) / D) * 0.04;
    }
    bk.emitTexturedGround();
    yield 0.3;
  } else {
    const { h, cap: caps } = w.terrain;
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const c = k * W + i;
        const y = h[c];
        const x = i - hw;
        const z = k - hd;
        const topColour = groundColour(caps[c], w.backdrop.ground);
        bk.topColors[c] = topColour;
        if (y >= bk.waterY[c] - 0.01) bk.face(2, y, x, z, x + 1, z + 1, topColour, null, -1, true, 1);
      }
      if (k % 8 === 7) yield (k / D) * 0.2;
    }
    bk.emitTerrainWalls();
    yield 0.3;
  }
  const nBoxes = w.boxes.length;
  for (let i = 0; i < nBoxes; i += 128) {
    bk.bakeBoxRange(i, Math.min(nBoxes, i + 128));
    yield 0.3 + Math.min(1, (i + 128) / (nBoxes || 1)) * 0.45;
  }
  const add = (bw: number, bh: number, bd: number, c: string, x: number, y: number, z: number) =>
    bk.solid({ x0: x - bw / 2, y0: y, z0: z - bd / 2, x1: x + bw / 2, y1: y + bh, z1: z + bd / 2, c }, -1, DAY, false);
  for (const f of w.flags) add(0.16, POLE, 0.16, C.cream, f.x, f.y, f.z);
  const vista = vistaOf(w, texturedGround ? Math.max(W, D) * 0.5 + 32 : Infinity);
  let far = vista.next();
  while (!far.done) {
    yield 0.75 + far.value * 0.25;
    far = vista.next();
  }
  const g = rgb(w.palette.ground);
  const M = 420;
  if (!bk.country) {
    for (const [x0, z0, x1, z1] of [
      [-M, -M, M, -hd],
      [-M, hd, M, M],
      [-M, -hd, -hw, hd],
      [hw, -hd, M, hd],
    ])
      bk.face(2, 0, x0, z0, x1, z1, g, DAY, -1, false, 400);
  }
  if (!bk.country) {
    for (const t of w.backdrop.trees) {
      const k = t.k;
      add(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', t.x, 0, t.z);
      add(3 * k, 1.6 * k, 3 * k, '#3f9148', t.x, 2 * k, t.z);
      add(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', t.x, 3.5 * k, t.z);
      add(k, 0.8 * k, k, '#66bd5c', t.x, 4.8 * k, t.z);
    }
  }
  const res = bk.out.done();
  return {
    ...res,
    wheels: Array.from(bk.wheels, ([pivot, mesh]) => ({ ...mesh.done(), motion: pivot })),
    vista: far.value,
    ...(bk.gOut && bk.groundData && bk.lightData && bk.bounceData
      ? {
          ground: {
            w: W,
            d: D,
            data: bk.groundData,
            lightData: bk.lightData,
            bounceData: bk.bounceData,
            mesh: bk.gOut.done(),
          },
        }
      : {}),
    ...(bk.nearOut && bk.nearOut.n ? { detailNear: bk.nearOut.done() } : {}),
    ...(bk.midOut && bk.midOut.n ? { detailMid: bk.midOut.done() } : {}),
  };
}
