// The stuff clouds are made of: a block of noise that fits onto itself on every side, made once, a little in each
// frame.
import { Data3DTexture, LinearFilter, RepeatWrapping, RGFormat, UnsignedByteType } from 'three';
import { numbers } from './wind.ts';

/** How many each way. */
const N = 64;

/**
 * Wisps, in the first number: soft noise over three sizes. Billows, in the second: round heaps, like those of a cloud
 * that boils up, over three sizes as well. Give it back `next()` until it is done.
 */
export function* noise(): Generator<void, Data3DTexture> {
  const data = new Uint8Array(N * N * N * 2);
  const rnd = numbers(4711);
  const soft = [4, 8, 16].map(m => ({ m, at: Float32Array.from({ length: m * m * m }, rnd) }));
  const heaps = [5, 10, 20].map(m => ({ m, at: Float32Array.from({ length: m * m * m * 3 }, rnd) }));
  const line = new Float32Array(N * 2);
  /** How far apart from its neighbours each cell is, for one row of the block at once. */
  const near = [0, 0, 0].map(() => new Float32Array(N));
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      line.fill(0);
      let share = 0.56;
      for (const { m, at } of soft) {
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
        for (let x = 0; x < N; x++) {
          const p = ((x + 0.5) / N) * m;
          const i = Math.floor(p);
          const a = p - i;
          const u = a * a * (3 - 2 * a);
          const i1 = (i + 1) % m;
          const g = (e: number, f: number, h: number) => at[(h * m + f) * m + e];
          const lo =
            (g(i, j, k) * (1 - u) + g(i1, j, k) * u) * (1 - v) + (g(i, j1, k) * (1 - u) + g(i1, j1, k) * u) * v;
          const hi =
            (g(i, j, k1) * (1 - u) + g(i1, j, k1) * u) * (1 - v) + (g(i, j1, k1) * (1 - u) + g(i1, j1, k1) * u) * v;
          line[x * 2] += (lo * (1 - w) + hi * w) * share;
        }
        share *= 0.5;
      }
      heaps.forEach(({ m, at }, o) => {
        const q = ((z + 0.5) / N) * m;
        const r = ((y + 0.5) / N) * m;
        const k = Math.floor(q);
        const j = Math.floor(r);
        const out = near[o].fill(9);
        for (let h = k - 1; h <= k + 1; h++) {
          for (let f = j - 1; f <= j + 1; f++) {
            for (let e = -1; e <= m; e++) {
              const s = ((((h + m) % m) * m + ((f + m) % m)) * m + ((e + m) % m)) * 3;
              const dz = h + at[s + 2] - q;
              const dy = f + at[s + 1] - r;
              const d2 = dz * dz + dy * dy;
              const px = ((e + at[s]) / m) * N;
              if (d2 > 1.6) continue;
              const span = (1.27 * N) / m;
              for (let x = Math.max(0, Math.ceil(px - span)); x <= Math.min(N - 1, px + span); x++) {
                const dx = ((x + 0.5 - px) / N) * m;
                const d = dx * dx + d2;
                if (d < out[x]) out[x] = d;
              }
            }
          }
        }
        for (let x = 0; x < N; x++) line[x * 2 + 1] += Math.max(0, 1 - Math.min(1, out[x])) * [0.6, 0.28, 0.12][o];
      });
      for (let x = 0, o = (z * N + y) * N * 2; x < N; x++, o += 2) {
        data[o] = 255 * Math.min(1, Math.max(0, (line[x * 2] - 0.49) * 1.9 + 0.5));
        data[o + 1] = 255 * Math.min(1, Math.max(0, (line[x * 2 + 1] - 0.2) * 1.3));
      }
      if (y % 16 === 15) yield;
    }
  }
  const t = new Data3DTexture(data, N, N, N);
  t.format = RGFormat;
  t.type = UnsignedByteType;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
