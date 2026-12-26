// Worker thread kernel for offline Paintball daylight path tracing (web/scripts/paintball-light.ts).
// Zero Three.js or map imports so workers spawn in milliseconds with minimal memory overhead.
// All hot raycasting functions are top-level and monomorphic over module-level typed arrays
// to avoid closure context overhead and V8 deoptimization across maps.
import { parentPort } from 'node:worker_threads';

export type TraceJob = {
  w: number;
  d: number;
  worldMaxY: number;
  bw8: number;
  sky: readonly [number, number, number];
  sun: readonly [number, number, number];
  sunDir: readonly [number, number, number];
  groundRgb: readonly [number, number, number];
  density: number;
  vertCount: number;
  /** Shared grid arrays (read-only). */
  hBuf: SharedArrayBuffer;
  startBuf: SharedArrayBuffer;
  /** Packed [y0, y1, x0, x1, z0, z1] per cell entry, sorted ascending by y0. */
  cboxBuf: SharedArrayBuffer;
  cidBuf: SharedArrayBuffer;
  cellMinYBuf: SharedArrayBuffer;
  cellTopBuf: SharedArrayBuffer;
  dilated32YBuf: SharedArrayBuffer;
  sunShadowHBuf: SharedArrayBuffer;
  boxColBuf: SharedArrayBuffer;
  soilColBuf: SharedArrayBuffer;
  /** Shared surface vertex attributes (read-only). */
  posBuf: SharedArrayBuffer;
  norBuf: SharedArrayBuffer;
  colBuf: SharedArrayBuffer;
  lampBuf: SharedArrayBuffer;
  /** Optional explicit opposite-vertex index per vertex if any patch has count % 4 !== 0. */
  oppBuf: SharedArrayBuffer | null;
  /** Shared output buffers and atomic work counters [nextVert, nextGroundRow]. */
  surfacesBuf: SharedArrayBuffer;
  groundBuf: SharedArrayBuffer;
  counterBuf: SharedArrayBuffer;
};

const SAMPLES = 96;
const MAX_BOUNCE_DIST = 32;
const MAX_SUN_DIST = 60;
const VERT_CHUNK = 256;
const GROUND_ROW_CHUNK = 1;

const RAY_A = new Float64Array(SAMPLES);
const RAY_B = new Float64Array(SAMPLES);
const RAY_C = new Float64Array(SAMPLES);
for (let i = 0; i < SAMPLES; i++) {
  const t = (i + 0.5) / SAMPLES;
  const angle = 2.39996323 * i + 0.31;
  const r = Math.sqrt(t);
  RAY_A[i] = r * Math.cos(angle);
  RAY_B[i] = r * Math.sin(angle);
  RAY_C[i] = Math.sqrt(1 - t);
}

const FACE_NX = [1, -1, 0, 0, 0, 0];
const FACE_NY = [0, 0, 1, -1, 0, 0];
const FACE_NZ = [0, 0, 0, 0, 1, -1];

// Precomputed ray tables for all 3 bounces × 6 cardinal faces × 96 samples:
// RFLT[rIdx * 8 + ...]: [dx, dy, dz, ix, iy, iz, aix, aiz]
// RINT[rIdx * 6 + ...]: [si, sk, oxLo, ozLo, dxPos, dzPos]
const RFLT = new Float64Array(3 * 6 * SAMPLES * 8);
const RINT = new Int8Array(3 * 6 * SAMPLES * 6);
const BOUNCE_MULTS = [1, 37, 59];
const BOUNCE_SHIFTS = [0, 13, 26];
for (let b = 0; b < 3; b++) {
  const mult = BOUNCE_MULTS[b];
  const shift = BOUNCE_SHIFTS[b];
  for (let f = 0; f < 6; f++) {
    const ax = FACE_NX[f];
    const ay = FACE_NY[f];
    const az = FACE_NZ[f];
    const side = Math.hypot(ax, az);
    const u = side ? az / side : 1;
    const v = side ? -ax / side : 0;
    for (let i = 0; i < SAMPLES; i++) {
      const ri = (i * mult + shift) % SAMPLES;
      const a = RAY_A[ri];
      const rb = RAY_B[ri];
      const c = RAY_C[ri];
      const dx = ax * c + u * a + ay * v * rb;
      const dy = ay * c + side * rb;
      const dz = az * c + v * a - ay * u * rb;
      const ix = 1 / dx;
      const iy = 1 / dy;
      const iz = 1 / dz;
      const idx = (b * 6 + f) * SAMPLES + i;
      const f8 = idx * 8;
      const i6 = idx * 6;
      RFLT[f8] = dx;
      RFLT[f8 + 1] = dy;
      RFLT[f8 + 2] = dz;
      RFLT[f8 + 3] = ix;
      RFLT[f8 + 4] = iy;
      RFLT[f8 + 5] = iz;
      RFLT[f8 + 6] = dx > 0 ? ix : -ix;
      RFLT[f8 + 7] = dz > 0 ? iz : -iz;
      RINT[i6] = dx > 0 ? 1 : -1;
      RINT[i6 + 1] = dz > 0 ? 1 : -1;
      RINT[i6 + 2] = dx > 0 ? 2 : 3;
      RINT[i6 + 3] = dz > 0 ? 4 : 5;
      RINT[i6 + 4] = dx > 0 ? 1 : 0;
      RINT[i6 + 5] = dz > 0 ? 1 : 0;
    }
  }
}

// Module-level monomorphic grid state (rebound once per map).
const EMPTY_F64 = new Float64Array(0);
const EMPTY_F32 = new Float32Array(0);
const EMPTY_I32 = new Int32Array(0);
let W = 0;
let D = 0;
let hw = 0;
let hd = 0;
let cells = 0;
let wMax = 0;
let bw8 = 0;
let h: Float64Array = EMPTY_F64;
let start: Int32Array = EMPTY_I32;
let cbox: Float64Array = EMPTY_F64;
let cid: Int32Array = EMPTY_I32;
let cMin: Float64Array = EMPTY_F64;
let cellTop: Float32Array = EMPTY_F32;
let dilated32Y: Float64Array = EMPTY_F64;
let sunShadowH: Float32Array = EMPTY_F32;
let boxCol: Float64Array = EMPTY_F64;
let soilCol: Float64Array = EMPTY_F64;

let skyUpR = 0;
let skyUpG = 0;
let skyUpB = 0;
let skyDnR = 0;
let skyDnG = 0;
let skyDnB = 0;
let gR = 0;
let gG = 0;
let gB = 0;
let sx = 0;
let sy = 0;
let sz = 0;
let isx = 0;
let isy = 0;
let isz = 0;
let sun3D = false;
let sDxPos = 0;
let sDzPos = 0;
let sSi = 0;
let sSk = 0;
let sSkW = 0;
let sIEnd = 0;
let sKEnd = 0;
let sOxLo = 2;
let sOxHi = 3;
let sOzLo = 4;
let sOzHi = 5;
let sAix = 0;
let sAiz = 0;
const faceSunLit = new Uint8Array(6);
const faceSunR = new Float64Array(6);
const faceSunG = new Float64Array(6);
const faceSunB = new Float64Array(6);

// Module-level output registers for zero-allocation raycasting and tracing.
let hitDist = 0;
let hitBox = -2;
let hitAxis = -1;
let hitSign = 0;
let envR = 0;
let envG = 0;
let envB = 0;

/** General raycast handling arbitrary origins (including outside the map) and axis-aligned rays. */
function castGeneral(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): boolean {
  if (oy >= wMax && dy >= 0) return false;
  const ix = dx ? 1 / dx : 0;
  const iy = dy ? 1 / dy : 0;
  const iz = dz ? 1 / dz : 0;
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
      const prevBest = best;
      for (let j = start[c], e = start[c + 1]; j < e; j++) {
        const o = j * 6;
        const by0 = cbox[o];
        const by1 = cbox[o + 1];
        let n = -Infinity;
        let f = Infinity;
        let a = 1;
        if (dx) {
          const p = (cbox[o + 2] - ox) * ix;
          const q = (cbox[o + 3] - ox) * ix;
          if (p < q) {
            n = p;
            f = q;
          } else {
            n = q;
            f = p;
          }
          a = 0;
        } else if (ox < cbox[o + 2] || ox >= cbox[o + 3]) continue;
        if (dy) {
          const p = (by0 - oy) * iy;
          const q = (by1 - oy) * iy;
          const m = p < q ? p : q;
          const hi = p < q ? q : p;
          if (m > n) {
            n = m;
            a = 1;
          }
          if (hi < f) f = hi;
        } else if (oy < by0 || oy >= by1) continue;
        if (dz) {
          const p = (cbox[o + 4] - oz) * iz;
          const q = (cbox[o + 5] - oz) * iz;
          const m = p < q ? p : q;
          const hi = p < q ? q : p;
          if (m > n) {
            n = m;
            a = 2;
          }
          if (hi < f) f = hi;
        } else if (oz < cbox[o + 4] || oz >= cbox[o + 5]) continue;
        if (n >= f || f <= 0) continue;
        if (n < 0) n = 0;
        if (n < best || (n === best && best < prevBest && cid[j] < box)) {
          best = n;
          axis = a;
          sign = (a === 0 ? dx : a === 1 ? dy : dz) > 0 ? -1 : 1;
          box = cid[j];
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

/** Fast upward raycast (dy > 0) for precomputed ray index `rIdx`. */
function castUp(ox: number, oy: number, oz: number, rIdx: number): boolean {
  if (oy >= wMax) return false;
  let i = Math.floor(ox + hw);
  let k = Math.floor(oz + hd);
  const f8 = rIdx * 8;
  if (i < 0 || i >= W || k < 0 || k >= D) {
    return castGeneral(ox, oy, oz, RFLT[f8], RFLT[f8 + 1], RFLT[f8 + 2], MAX_BOUNCE_DIST);
  }
  const i6 = rIdx * 6;
  const dy = RFLT[f8 + 1];
  const ix = RFLT[f8 + 3];
  const iy = RFLT[f8 + 4];
  const iz = RFLT[f8 + 5];
  const aix = RFLT[f8 + 6];
  const aiz = RFLT[f8 + 7];
  const si = RINT[i6];
  const sk = RINT[i6 + 1];
  const oxLo = RINT[i6 + 2];
  const oxHi = 5 - oxLo;
  const ozLo = RINT[i6 + 3];
  const ozHi = 9 - ozLo;
  const skW = sk * W;
  const iEnd = si > 0 ? W : -1;
  const kEnd = sk > 0 ? D : -1;
  let tx = (i + RINT[i6 + 4] - hw - ox) * ix;
  let tz = (k + RINT[i6 + 5] - hd - oz) * iz;
  let c = k * W + i;
  let t = 0;
  let best = MAX_BOUNCE_DIST;
  let face = -1;
  let axis = -1;
  let sign = 0;
  let box = -2;
  for (;;) {
    const y0 = oy + dy * t;
    if (y0 >= wMax) break;
    if (y0 < cellTop[c]) {
      if (y0 < h[c]) {
        best = t;
        axis = face < 0 ? 1 : face;
        sign = axis === 1 ? 1 : axis === 0 ? -si : -sk;
        box = -1;
        break;
      }
      const out = tx < tz ? (tx < best ? tx : best) : tz < best ? tz : best;
      const y1 = oy + dy * out;
      if (y1 > cMin[c]) {
        const prevBest = best;
        for (let j = start[c], e = start[c + 1]; j < e; j++) {
          const o = j * 6;
          const by0 = cbox[o];
          if (y1 <= by0) break;
          const by1 = cbox[o + 1];
          if (y0 >= by1) continue;
          let n = (cbox[o + oxLo] - ox) * ix;
          let f = (cbox[o + oxHi] - ox) * ix;
          if (f <= 0 || n > best) continue;
          let a = 0;
          const n1 = (by0 - oy) * iy;
          const f1 = (by1 - oy) * iy;
          if (n1 > n) {
            n = n1;
            a = 1;
          }
          if (f1 < f) f = f1;
          if (n >= f || f <= 0 || n > best) continue;
          const n2 = (cbox[o + ozLo] - oz) * iz;
          const f2 = (cbox[o + ozHi] - oz) * iz;
          if (n2 > n) {
            n = n2;
            a = 2;
          }
          if (f2 < f) f = f2;
          if (n >= f || f <= 0) continue;
          if (n < 0) n = 0;
          if (n < best || (n === best && best < prevBest && cid[j] < box)) {
            best = n;
            axis = a;
            sign = a === 0 ? -si : a === 1 ? -1 : -sk;
            box = cid[j];
          }
        }
      }
      if (best <= out) break;
    }
    if (tx <= tz) {
      if (tx >= best) break;
      t = tx;
      i += si;
      c += si;
      tx += aix;
      face = 0;
      if (i === iEnd) break;
    } else {
      if (tz >= best) break;
      t = tz;
      k += sk;
      c += skW;
      tz += aiz;
      face = 2;
      if (k === kEnd) break;
    }
  }
  if (box === -2) return false;
  hitDist = best;
  hitBox = box;
  hitAxis = axis;
  hitSign = sign;
  return true;
}

/** Fast downward raycast (dy < 0) for precomputed ray index `rIdx`. */
function castDown(ox: number, oy: number, oz: number, rIdx: number): boolean {
  let i = Math.floor(ox + hw);
  let k = Math.floor(oz + hd);
  const f8 = rIdx * 8;
  if (i < 0 || i >= W || k < 0 || k >= D) {
    return castGeneral(ox, oy, oz, RFLT[f8], RFLT[f8 + 1], RFLT[f8 + 2], MAX_BOUNCE_DIST);
  }
  const i6 = rIdx * 6;
  const dy = RFLT[f8 + 1];
  const ix = RFLT[f8 + 3];
  const iy = RFLT[f8 + 4];
  const iz = RFLT[f8 + 5];
  const aix = RFLT[f8 + 6];
  const aiz = RFLT[f8 + 7];
  const si = RINT[i6];
  const sk = RINT[i6 + 1];
  const oxLo = RINT[i6 + 2];
  const oxHi = 5 - oxLo;
  const ozLo = RINT[i6 + 3];
  const ozHi = 9 - ozLo;
  const skW = sk * W;
  const iEnd = si > 0 ? W : -1;
  const kEnd = sk > 0 ? D : -1;
  let tx = (i + RINT[i6 + 4] - hw - ox) * ix;
  let tz = (k + RINT[i6 + 5] - hd - oz) * iz;
  let c = k * W + i;
  let t = 0;
  let best = MAX_BOUNCE_DIST;
  let face = -1;
  let axis = -1;
  let sign = 0;
  let box = -2;
  for (;;) {
    const out = tx < tz ? (tx < best ? tx : best) : tz < best ? tz : best;
    const y0 = oy + dy * t;
    const top = h[c];
    if (y0 < top) {
      best = t;
      axis = face < 0 ? 1 : face;
      sign = axis === 1 ? 1 : axis === 0 ? -si : -sk;
      box = -1;
      break;
    }
    if (oy + dy * out <= top) {
      const gr = (top - oy) * iy;
      if (gr <= out && gr < best) {
        best = gr;
        axis = 1;
        sign = 1;
        box = -1;
      }
    }
    if (y0 > cMin[c]) {
      const prevBest = best;
      for (let j = start[c], e = start[c + 1]; j < e; j++) {
        const o = j * 6;
        const by0 = cbox[o];
        if (y0 <= by0) break;
        const by1 = cbox[o + 1];
        let n = (cbox[o + oxLo] - ox) * ix;
        let f = (cbox[o + oxHi] - ox) * ix;
        if (f <= 0 || n > best) continue;
        let a = 0;
        const n1 = (by1 - oy) * iy;
        const f1 = (by0 - oy) * iy;
        if (n1 > n) {
          n = n1;
          a = 1;
        }
        if (f1 < f) f = f1;
        if (n >= f || f <= 0 || n > best) continue;
        const n2 = (cbox[o + ozLo] - oz) * iz;
        const f2 = (cbox[o + ozHi] - oz) * iz;
        if (n2 > n) {
          n = n2;
          a = 2;
        }
        if (f2 < f) f = f2;
        if (n >= f || f <= 0) continue;
        if (n < 0) n = 0;
        if (n < best || (n === best && best < prevBest && cid[j] < box)) {
          best = n;
          axis = a;
          sign = a === 0 ? -si : a === 1 ? 1 : -sk;
          box = cid[j];
        }
      }
    }
    if (best <= out) break;
    if (tx <= tz) {
      if (tx >= best) break;
      t = tx;
      i += si;
      c += si;
      tx += aix;
      face = 0;
      if (i === iEnd) {
        if (box === -2 && oy >= 0) {
          const ogr = -oy * iy;
          if (ogr < MAX_BOUNCE_DIST && ogr > t) {
            best = ogr;
            axis = 1;
            sign = 1;
            box = -1;
          }
        }
        break;
      }
    } else {
      if (tz >= best) break;
      t = tz;
      k += sk;
      c += skW;
      tz += aiz;
      face = 2;
      if (k === kEnd) {
        if (box === -2 && oy >= 0) {
          const ogr = -oy * iy;
          if (ogr < MAX_BOUNCE_DIST && ogr > t) {
            best = ogr;
            axis = 1;
            sign = 1;
            box = -1;
          }
        }
        break;
      }
    }
  }
  if (box === -2) return false;
  hitDist = best;
  hitBox = box;
  hitAxis = axis;
  hitSign = sign;
  return true;
}

/** Fast direct-sun visibility test with O(1) clearance check + tight upward DDA. */
function isSunny(ox: number, oy: number, oz: number): boolean {
  if (oy >= wMax && sy >= 0) return true;
  let i = Math.floor(ox + hw);
  let k = Math.floor(oz + hd);
  if (i < 0 || i >= W || k < 0 || k >= D || !sun3D) {
    return !castGeneral(ox, oy, oz, sx, sy, sz, MAX_SUN_DIST);
  }
  let c = k * W + i;
  if (oy > sunShadowH[c]) return true;
  let tx = (i + sDxPos - hw - ox) * isx;
  let tz = (k + sDzPos - hd - oz) * isz;
  let t = 0;
  for (;;) {
    const y0 = oy + sy * t;
    if (y0 >= wMax) return true;
    if (y0 < cellTop[c]) {
      if (y0 < h[c]) return false;
      const out = tx < tz ? (tx < MAX_SUN_DIST ? tx : MAX_SUN_DIST) : tz < MAX_SUN_DIST ? tz : MAX_SUN_DIST;
      const y1 = oy + sy * out;
      if (y1 > cMin[c]) {
        for (let j = start[c], e = start[c + 1]; j < e; j++) {
          const o = j * 6;
          const by0 = cbox[o];
          if (y1 <= by0) break;
          const by1 = cbox[o + 1];
          if (y0 >= by1) continue;
          let n = (cbox[o + sOxLo] - ox) * isx;
          let f = (cbox[o + sOxHi] - ox) * isx;
          if (f <= 0 || n >= MAX_SUN_DIST) continue;
          const n1 = (by0 - oy) * isy;
          const f1 = (by1 - oy) * isy;
          if (n1 > n) n = n1;
          if (f1 < f) f = f1;
          if (n >= f || f <= 0 || n >= MAX_SUN_DIST) continue;
          const n2 = (cbox[o + sOzLo] - oz) * isz;
          const f2 = (cbox[o + sOzHi] - oz) * isz;
          if (n2 > n) n = n2;
          if (f2 < f) f = f2;
          if (n < f && f > 0 && n < MAX_SUN_DIST) return false;
        }
      }
    }
    if (tx <= tz) {
      if (tx >= MAX_SUN_DIST) return true;
      t = tx;
      i += sSi;
      c += sSi;
      tx += sAix;
      if (i === sIEnd) return true;
    } else {
      if (tz >= MAX_SUN_DIST) return true;
      t = tz;
      k += sSk;
      c += sSkW;
      tz += sAiz;
      if (k === sKEnd) return true;
    }
  }
}

/** Traces 96 3-bounce diffuse paths from (x, y, z) for a cardinal face (0..5) or arbitrary normal (face0 === -1). */
function tracePoint(x: number, y: number, z: number, nx: number, ny: number, nz: number, face0: number) {
  const ci = Math.floor(x + hw);
  const ck = Math.floor(z + hd);
  const localMax32 = ci >= 0 && ci < W && ck >= 0 && ck < D ? dilated32Y[(ck >> 3) * bw8 + (ci >> 3)] : wMax;
  if (face0 === 2 && y > localMax32) {
    envR = 0.035 + skyUpR;
    envG = 0.035 + skyUpG;
    envB = 0.035 + skyUpB;
    return;
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const b0Base = face0 >= 0 ? face0 * SAMPLES : 0;
  let rotSide = 0;
  let rotU = 1;
  let rotV = 0;
  if (face0 < 0) {
    rotSide = Math.hypot(nx, nz);
    rotU = rotSide ? nz / rotSide : 1;
    rotV = rotSide ? -nx / rotSide : 0;
  }

  for (let i = 0; i < SAMPLES; i++) {
    // ---- Bounce 0 ----
    let dx: number, dy: number, dz: number, hit: boolean;
    if (face0 >= 0) {
      const r0 = b0Base + i;
      const f8 = r0 * 8;
      dx = RFLT[f8];
      dy = RFLT[f8 + 1];
      dz = RFLT[f8 + 2];
      hit = dy > 0 ? (y > localMax32 ? false : castUp(x, y, z, r0)) : castDown(x, y, z, r0);
    } else {
      const a = RAY_A[i];
      const b = RAY_B[i];
      const c = RAY_C[i];
      dx = nx * c + rotU * a + ny * rotV * b;
      dy = ny * c + rotSide * b;
      dz = nz * c + rotV * a - ny * rotU * b;
      hit = dy > 0 && y > localMax32 ? false : castGeneral(x, y, z, dx, dy, dz, MAX_BOUNCE_DIST);
    }
    if (!hit) {
      if (dy > 0) {
        sumR += skyUpR;
        sumG += skyUpG;
        sumB += skyUpB;
      } else {
        sumR += skyDnR;
        sumG += skyDnG;
        sumB += skyDnB;
      }
      continue;
    }

    const hx0 = x + dx * hitDist;
    const hy0 = y + dy * hitDist;
    const hz0 = z + dz * hitDist;
    const f1 = (hitAxis << 1) | (hitSign < 0 ? 1 : 0);
    let r0c: number, g0c: number, b0c: number;
    if (hitBox >= 0) {
      const co = hitBox * 3;
      r0c = boxCol[co];
      g0c = boxCol[co + 1];
      b0c = boxCol[co + 2];
    } else {
      const si = Math.floor(hz0 + hd) * W + Math.floor(hx0 + hw);
      if (si >= 0 && si < cells) {
        const co = si * 3;
        r0c = soilCol[co];
        g0c = soilCol[co + 1];
        b0c = soilCol[co + 2];
      } else {
        r0c = gR;
        g0c = gG;
        b0c = gB;
      }
    }
    const px1 = hitAxis === 0 ? hx0 + hitSign * 0.006 : hx0;
    const py1 = hitAxis === 1 ? hy0 + hitSign * 0.006 : hy0;
    const pz1 = hitAxis === 2 ? hz0 + hitSign * 0.006 : hz0;
    if (faceSunLit[f1] && isSunny(px1, py1, pz1)) {
      sumR += r0c * faceSunR[f1];
      sumG += g0c * faceSunG[f1];
      sumB += b0c * faceSunB[f1];
    }

    // ---- Bounce 1 ----
    const r1 = (6 + f1) * SAMPLES + i;
    const f81 = r1 * 8;
    const dx1 = RFLT[f81];
    const dy1 = RFLT[f81 + 1];
    const dz1 = RFLT[f81 + 2];
    if (!(dy1 > 0 ? castUp(px1, py1, pz1, r1) : castDown(px1, py1, pz1, r1))) {
      if (dy1 > 0) {
        sumR += r0c * skyUpR;
        sumG += g0c * skyUpG;
        sumB += b0c * skyUpB;
      } else {
        sumR += r0c * skyDnR;
        sumG += g0c * skyDnG;
        sumB += b0c * skyDnB;
      }
      continue;
    }

    const hx1 = px1 + dx1 * hitDist;
    const hy1 = py1 + dy1 * hitDist;
    const hz1 = pz1 + dz1 * hitDist;
    const f2 = (hitAxis << 1) | (hitSign < 0 ? 1 : 0);
    let r1c: number, g1c: number, b1c: number;
    if (hitBox >= 0) {
      const co = hitBox * 3;
      r1c = r0c * boxCol[co];
      g1c = g0c * boxCol[co + 1];
      b1c = b0c * boxCol[co + 2];
    } else {
      const si = Math.floor(hz1 + hd) * W + Math.floor(hx1 + hw);
      if (si >= 0 && si < cells) {
        const co = si * 3;
        r1c = r0c * soilCol[co];
        g1c = g0c * soilCol[co + 1];
        b1c = b0c * soilCol[co + 2];
      } else {
        r1c = r0c * gR;
        g1c = g0c * gG;
        b1c = b0c * gB;
      }
    }
    const px2 = hitAxis === 0 ? hx1 + hitSign * 0.006 : hx1;
    const py2 = hitAxis === 1 ? hy1 + hitSign * 0.006 : hy1;
    const pz2 = hitAxis === 2 ? hz1 + hitSign * 0.006 : hz1;
    if (faceSunLit[f2] && isSunny(px2, py2, pz2)) {
      sumR += r1c * faceSunR[f2];
      sumG += g1c * faceSunG[f2];
      sumB += b1c * faceSunB[f2];
    }

    // ---- Bounce 2 (final bounce) ----
    const r2 = (12 + f2) * SAMPLES + i;
    const f82 = r2 * 8;
    const dx2 = RFLT[f82];
    const dy2 = RFLT[f82 + 1];
    const dz2 = RFLT[f82 + 2];
    if (!(dy2 > 0 ? castUp(px2, py2, pz2, r2) : castDown(px2, py2, pz2, r2))) {
      if (dy2 > 0) {
        sumR += r1c * skyUpR;
        sumG += g1c * skyUpG;
        sumB += b1c * skyUpB;
      } else {
        sumR += r1c * skyDnR;
        sumG += g1c * skyDnG;
        sumB += b1c * skyDnB;
      }
      continue;
    }

    const f3 = (hitAxis << 1) | (hitSign < 0 ? 1 : 0);
    if (!faceSunLit[f3]) continue;
    const hx2 = px2 + dx2 * hitDist;
    const hy2 = py2 + dy2 * hitDist;
    const hz2 = pz2 + dz2 * hitDist;
    const px3 = hitAxis === 0 ? hx2 + hitSign * 0.006 : hx2;
    const py3 = hitAxis === 1 ? hy2 + hitSign * 0.006 : hy2;
    const pz3 = hitAxis === 2 ? hz2 + hitSign * 0.006 : hz2;
    if (!isSunny(px3, py3, pz3)) continue;
    if (hitBox >= 0) {
      const co = hitBox * 3;
      sumR += r1c * boxCol[co] * faceSunR[f3];
      sumG += g1c * boxCol[co + 1] * faceSunG[f3];
      sumB += b1c * boxCol[co + 2] * faceSunB[f3];
    } else {
      const si = Math.floor(hz2 + hd) * W + Math.floor(hx2 + hw);
      if (si >= 0 && si < cells) {
        const co = si * 3;
        sumR += r1c * soilCol[co] * faceSunR[f3];
        sumG += g1c * soilCol[co + 1] * faceSunG[f3];
        sumB += b1c * soilCol[co + 2] * faceSunB[f3];
      } else {
        sumR += r1c * gR * faceSunR[f3];
        sumG += g1c * gG * faceSunG[f3];
        sumB += b1c * gB * faceSunB[f3];
      }
    }
  }

  envR = 0.035 + sumR / SAMPLES;
  envG = 0.035 + sumG / SAMPLES;
  envB = 0.035 + sumB / SAMPLES;
}

function runJob(job: TraceJob) {
  W = job.w;
  D = job.d;
  hw = W * 0.5;
  hd = D * 0.5;
  cells = W * D;
  wMax = job.worldMaxY;
  bw8 = job.bw8;

  h = new Float64Array(job.hBuf);
  start = new Int32Array(job.startBuf);
  cbox = new Float64Array(job.cboxBuf);
  cid = new Int32Array(job.cidBuf);
  cMin = new Float64Array(job.cellMinYBuf);
  cellTop = new Float32Array(job.cellTopBuf);
  dilated32Y = new Float64Array(job.dilated32YBuf);
  sunShadowH = new Float32Array(job.sunShadowHBuf);
  boxCol = new Float64Array(job.boxColBuf);
  soilCol = new Float64Array(job.soilColBuf);

  skyUpR = 0.62 * job.sky[0];
  skyUpG = 0.62 * job.sky[1];
  skyUpB = 0.62 * job.sky[2];
  skyDnR = 0.16 * job.sky[0];
  skyDnG = 0.16 * job.sky[1];
  skyDnB = 0.16 * job.sky[2];
  gR = job.groundRgb[0];
  gG = job.groundRgb[1];
  gB = job.groundRgb[2];

  sx = job.sunDir[0];
  sy = job.sunDir[1];
  sz = job.sunDir[2];
  isx = sx ? 1 / sx : 0;
  isy = sy ? 1 / sy : 0;
  isz = sz ? 1 / sz : 0;
  sun3D = sx !== 0 && sy > 0 && sz !== 0;
  sDxPos = sx > 0 ? 1 : 0;
  sDzPos = sz > 0 ? 1 : 0;
  sSi = sx > 0 ? 1 : -1;
  sSk = sz > 0 ? 1 : -1;
  sSkW = sSk * W;
  sIEnd = sx > 0 ? W : -1;
  sKEnd = sz > 0 ? D : -1;
  sOxLo = sx > 0 ? 2 : 3;
  sOxHi = 5 - sOxLo;
  sOzLo = sz > 0 ? 4 : 5;
  sOzHi = 9 - sOzLo;
  sAix = sx > 0 ? isx : -isx;
  sAiz = sz > 0 ? isz : -isz;

  const sunR = job.sun[0];
  const sunG = job.sun[1];
  const sunB = job.sun[2];
  for (let f = 0; f < 6; f++) {
    const cosine = FACE_NX[f] * sx + FACE_NY[f] * sy + FACE_NZ[f] * sz;
    if (cosine > 0) {
      faceSunLit[f] = 1;
      const k = 1.18 * cosine;
      faceSunR[f] = k * sunR;
      faceSunG[f] = k * sunG;
      faceSunB[f] = k * sunB;
    } else {
      faceSunLit[f] = 0;
      faceSunR[f] = 0;
      faceSunG[f] = 0;
      faceSunB[f] = 0;
    }
  }

  const pos = new Float32Array(job.posBuf);
  const nor = new Int8Array(job.norBuf);
  const col = new Uint16Array(job.colBuf);
  const lamp = new Uint8Array(job.lampBuf);
  const opp = job.oppBuf ? new Int32Array(job.oppBuf) : null;
  const surfaces = new Uint8Array(job.surfacesBuf);
  const ground = new Uint8Array(job.groundBuf);
  const counter = new Int32Array(job.counterBuf);

  // ---- Phase 1: Surface vertices (dynamic work stealing) ----
  const vertCount = job.vertCount;
  for (;;) {
    const v0 = Atomics.add(counter, 0, VERT_CHUNK);
    if (v0 >= vertCount) break;
    const v1 = v0 + VERT_CHUNK < vertCount ? v0 + VERT_CHUNK : vertCount;
    for (let i = v0; i < v1; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const opposite = opp ? opp[i] : i ^ 2;
      const o3 = opposite * 3;
      const bnx = nor[i4];
      const bny = nor[i4 + 1];
      const bnz = nor[i4 + 2];
      const nx = bnx <= -127 ? -1 : bnx / 127;
      const ny = bny <= -127 ? -1 : bny / 127;
      const nz = bnz <= -127 ? -1 : bnz / 127;
      let face0 = -1;
      if (bny === 0 && bnz === 0) {
        if (bnx === 127) face0 = 0;
        else if (bnx <= -127) face0 = 1;
      } else if (bnx === 0 && bnz === 0) {
        if (bny === 127) face0 = 2;
        else if (bny <= -127) face0 = 3;
      } else if (bnx === 0 && bny === 0) {
        if (bnz === 127) face0 = 4;
        else if (bnz <= -127) face0 = 5;
      }
      const ax = pos[i3];
      const dx = pos[o3] - ax;
      const ay = pos[i3 + 1];
      const dy = pos[o3 + 1] - ay;
      const az = pos[i3 + 2];
      const dz = pos[o3 + 2] - az;
      const px = ax + Math.sign(dx) * Math.min(0.045, Math.abs(dx) * 0.2) + nx * 0.008;
      const py = ay + Math.sign(dy) * Math.min(0.045, Math.abs(dy) * 0.2) + ny * 0.008;
      const pz = az + Math.sign(dz) * Math.min(0.045, Math.abs(dz) * 0.2) + nz * 0.008;
      tracePoint(px, py, pz, nx, ny, nz, face0);
      const cr = col[i4] / 65535;
      const cg = col[i4 + 1] / 65535;
      const cb = col[i4 + 2] / 65535;
      const lr = 2 * (lamp[i4] / 255);
      const lg = 2 * (lamp[i4 + 1] / 255);
      const lb = 2 * (lamp[i4 + 2] / 255);
      const vr = Math.round(Math.sqrt(cr * (envR + lr) * 0.5) * 255);
      const vg = Math.round(Math.sqrt(cg * (envG + lg) * 0.5) * 255);
      const vb = Math.round(Math.sqrt(cb * (envB + lb) * 0.5) * 255);
      surfaces[i3] = vr > 255 ? 255 : vr;
      surfaces[i3 + 1] = vg > 255 ? 255 : vg;
      surfaces[i3 + 2] = vb > 255 ? 255 : vb;
    }
  }

  // ---- Phase 2: Ground texels (dynamic work stealing by rows) ----
  const density = job.density;
  const invD = 1 / density;
  const gw = W * density;
  const gd = D * density;
  for (;;) {
    const j0 = Atomics.add(counter, 1, GROUND_ROW_CHUNK);
    if (j0 >= gd) break;
    const j1 = j0 + GROUND_ROW_CHUNK < gd ? j0 + GROUND_ROW_CHUNK : gd;
    for (let j = j0; j < j1; j++) {
      const z = (j + 0.5) * invD - hd;
      const tz = Math.floor(z + hd);
      const rowH = tz >= 0 && tz < D ? tz * W : -1;
      let off = j * gw * 4;
      for (let i = 0; i < gw; i++) {
        const x = (i + 0.5) * invD - hw;
        const tx = Math.floor(x + hw);
        const gh = rowH >= 0 && tx >= 0 && tx < W ? h[rowH + tx] : 0;
        tracePoint(x, gh + 0.008, z, 0, 1, 0, 2);
        const vr = Math.round(Math.sqrt(envR * 0.5) * 255);
        const vg = Math.round(Math.sqrt(envG * 0.5) * 255);
        const vb = Math.round(Math.sqrt(envB * 0.5) * 255);
        ground[off++] = vr > 255 ? 255 : vr;
        ground[off++] = vg > 255 ? 255 : vg;
        ground[off++] = vb > 255 ? 255 : vb;
        ground[off++] = 255;
      }
    }
  }
}

if (parentPort) {
  parentPort.on('message', (job: TraceJob) => {
    runJob(job);
    parentPort!.postMessage(0);
  });
}
