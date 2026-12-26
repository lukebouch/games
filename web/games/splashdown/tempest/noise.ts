// The stuff clouds are made of: a block of noise that fits onto itself on every side, made once, a little in each
// frame.
import { Data3DTexture, LinearFilter, RepeatWrapping, RGFormat, UnsignedByteType } from 'three';
import { numbers } from './wind.ts';

/** How many each way. */
const N = 64;
/** Cells across the block for each size of wisp and of billow, and how much each size of billow counts for. */
const WISPS = [4, 8, 16];
const BILLOWS = [5, 10, 20];
const HEAPED = [0.6, 0.28, 0.12];

/** Numbers by chance for a block of cells, `across` of them each way. */
type Cells = { across: number; at: Float32Array };

/**
 * Wisps, in the first number: soft noise over three sizes. Billows, in the second: round heaps, like those of a cloud
 * that boils up, over three sizes as well. Give it back `next()` until it is done.
 */
export function* noise(): Generator<void, Data3DTexture> {
  const data = new Uint8Array(N * N * N * 2);
  const rnd = numbers(4711);
  const soft = WISPS.map((m): Cells => ({ across: m, at: Float32Array.from({ length: m * m * m }, rnd) }));
  const heaps = BILLOWS.map((m): Cells => ({ across: m, at: Float32Array.from({ length: m * m * m * 3 }, rnd) }));
  // One row of the block at a time: both numbers for each place in it, and how near the closest heap is.
  const row = new Float32Array(N * 2);
  const near = new Float32Array(N);
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      row.fill(0);
      let share = 0.56;
      for (const cells of soft) {
        addWisps(row, cells, y, z, share);
        share *= 0.5;
      }
      heaps.forEach((cells, n) => addBillows(row, near, cells, y, z, HEAPED[n]));
      for (let x = 0, o = (z * N + y) * N * 2; x < N; x++, o += 2) {
        data[o] = 255 * Math.min(1, Math.max(0, (row[x * 2] - 0.49) * 1.9 + 0.5));
        data[o + 1] = 255 * Math.min(1, Math.max(0, (row[x * 2 + 1] - 0.2) * 1.3));
      }
      if (y % 16 === 15) yield;
    }
  }
  return texture(data);
}

/** Soft noise of one size along a row, blended smoothly between the corners of its cells. */
function addWisps(row: Float32Array, { across: m, at }: Cells, y: number, z: number, share: number) {
  const q = ((z + 0.5) / N) * m;
  const r = ((y + 0.5) / N) * m;
  const k = Math.floor(q);
  const j = Math.floor(r);
  const c = q - k;
  const b = r - j;
  const w = c * c * (3 - 2 * c);
  const v = b * b * (3 - 2 * b);
  const k1 = (k + 1) % m;
  const j1 = (j + 1) % m;
  const corner = (i: number, j: number, k: number) => at[(k * m + j) * m + i];
  for (let x = 0; x < N; x++) {
    const p = ((x + 0.5) / N) * m;
    const i = Math.floor(p);
    const a = p - i;
    const u = a * a * (3 - 2 * a);
    const i1 = (i + 1) % m;
    const lo =
      (corner(i, j, k) * (1 - u) + corner(i1, j, k) * u) * (1 - v) +
      (corner(i, j1, k) * (1 - u) + corner(i1, j1, k) * u) * v;
    const hi =
      (corner(i, j, k1) * (1 - u) + corner(i1, j, k1) * u) * (1 - v) +
      (corner(i, j1, k1) * (1 - u) + corner(i1, j1, k1) * u) * v;
    row[x * 2] += (lo * (1 - w) + hi * w) * share;
  }
}

/** Round heaps of one size along a row, one about a spot somewhere in each cell. `near` is only to work in. */
function addBillows(
  row: Float32Array,
  near: Float32Array,
  { across: m, at }: Cells,
  y: number,
  z: number,
  share: number,
) {
  const q = ((z + 0.5) / N) * m;
  const r = ((y + 0.5) / N) * m;
  const k = Math.floor(q);
  const j = Math.floor(r);
  // How far along the row a heap still matters.
  const span = (1.27 * N) / m;
  near.fill(9);
  for (let h = k - 1; h <= k + 1; h++) {
    for (let f = j - 1; f <= j + 1; f++) {
      for (let e = -1; e <= m; e++) {
        const s = ((((h + m) % m) * m + ((f + m) % m)) * m + ((e + m) % m)) * 3;
        const dz = h + at[s + 2] - q;
        const dy = f + at[s + 1] - r;
        const d2 = dz * dz + dy * dy;
        if (d2 > 1.6) continue;
        const middle = ((e + at[s]) / m) * N;
        for (let x = Math.max(0, Math.ceil(middle - span)); x <= Math.min(N - 1, middle + span); x++) {
          const dx = ((x + 0.5 - middle) / N) * m;
          const d = dx * dx + d2;
          if (d < near[x]) near[x] = d;
        }
      }
    }
  }
  for (let x = 0; x < N; x++) row[x * 2 + 1] += Math.max(0, 1 - Math.min(1, near[x])) * share;
}

function texture(data: Uint8Array<ArrayBuffer>) {
  const t = new Data3DTexture(data, N, N, N);
  t.format = RGFormat;
  t.type = UnsignedByteType;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
