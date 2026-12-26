// What the shaders of a great wave read: the two steps it goes between as pictures, the outline of a breaker, and foam.
import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
  Vector4,
} from 'three';
import type { Bed } from './bed.ts';
import { CELL } from './water.ts';
import { LONG } from './wave.ts';

/**
 * A breaker's outline, from its foot to its top: how far forward it reaches and how high, in heights of the wave. The
 * face is hollow, the lip is thrown out ahead of it and comes down at the tip.
 * In between, it is where the water would be anyway for the front of a wave WIDE heights long.
 */
const OUTLINE = [
  [0, 1.0, 0],
  [0.1, 0.42, 0.06],
  [0.24, 0.06, 0.24],
  [0.4, -0.04, 0.5],
  [0.54, 0.06, 0.8],
  [0.64, 0.34, 1.08],
  [0.73, 0.78, 1.16],
  [0.81, 1.08, 0.94],
  [0.86, 0.86, 1.24],
  [0.92, 0.3, 1.34],
  [1, -0.85, 1.06],
] as const;
const WIDE = 2.4;
/** The same as offsets to where the water would be, in a row of a picture. */
function outline() {
  const n = 64;
  const data = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1);
    const j = Math.max(
      1,
      OUTLINE.findIndex(p => p[0] >= q),
    );
    const a = OUTLINE[j - 1];
    const b = OUTLINE[j];
    const t = (q - a[0]) / (b[0] - a[0]);
    const u = t * t * (3 - 2 * t);
    data[i * 4] = DataUtils.toHalfFloat(a[1] + (b[1] - a[1]) * u - WIDE * (0.5 - q));
    data[i * 4 + 1] = DataUtils.toHalfFloat(a[2] + (b[2] - a[2]) * u);
  }
  return picture(data, n, 1);
}
/** A picture of four half floats a cell, blended from cell to cell. */
export function picture(data: Uint16Array, w: number, h: number) {
  const t = new DataTexture(data, w, h, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
/**
 * Foam as it lies on water: webs of it round open holes, one number for how much foam it takes to show there, and one
 * of plain noise. It repeats every LACE metres.
 */
export const LACE = 32;
function lace() {
  const n = 192;
  const cells = 22;
  const data = new Uint8Array(n * n * 4);
  const at: number[] = [];
  let s = 7;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 2 ** 32;
  };
  const grid = (m: number) => {
    const v = Array.from({ length: m * m }, rnd);
    return (x: number, y: number) => {
      const p = x * m;
      const q = y * m;
      const i = Math.floor(p);
      const k = Math.floor(q);
      const a = p - i;
      const b = q - k;
      const u = a * a * (3 - 2 * a);
      const w = b * b * (3 - 2 * b);
      const g = (e: number, f: number) => v[(((f % m) + m) % m) * m + (((e % m) + m) % m)];
      return (g(i, k) * (1 - u) + g(i + 1, k) * u) * (1 - w) + (g(i, k + 1) * (1 - u) + g(i + 1, k + 1) * u) * w;
    };
  };
  for (let i = 0; i < cells * cells; i++)
    at.push(((i % cells) + rnd()) / cells, (Math.floor(i / cells) + rnd()) / cells);
  const wide = grid(9);
  const fine = grid(40);
  const warp = grid(16);
  const bend = grid(17);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = (x + 0.5) / n + (warp(x / n, y / n) - 0.5) * 0.05;
      const q = (y + 0.5) / n + (bend(x / n, y / n) - 0.5) * 0.05;
      const i = Math.floor(p * cells);
      const k = Math.floor(q * cells);
      let a = 9;
      let b = 9;
      for (let f = k - 2; f <= k + 2; f++) {
        for (let e = i - 2; e <= i + 2; e++) {
          const o = (((f + cells) % cells) * cells + ((e + cells) % cells)) * 2;
          const dx = at[o] + (e < 0 ? -1 : e >= cells ? 1 : 0) - p;
          const dy = at[o + 1] + (f < 0 ? -1 : f >= cells ? 1 : 0) - q;
          const d = Math.sqrt(dx * dx + dy * dy) * cells;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      }
      const web = Math.max(0, 1 - (b - a) * 2.1);
      const o = (y * n + x) * 4;
      data[o] = 255 * Math.min(1, Math.max(0, 0.52 * web + 0.33 * wide(x / n, y / n) + 0.25 * fine(x / n, y / n)));
      data[o + 1] = 255 * fine(x / n, y / n);
      data[o + 2] = 255 * wide(y / n, x / n);
      data[o + 3] = 255;
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Everything the shaders read, WebGL's here and Ultra's in ultra.ts. */
export function uniforms(b: Bed) {
  const n = b.nx * b.nz * 4;
  const blank = () => picture(new Uint16Array(n), b.nx, b.nz);
  const far = () => picture(new Uint16Array(LONG * 3 * 4), LONG, 3);
  return {
    rise0: { value: blank() },
    rise1: { value: blank() },
    lean0: { value: blank() },
    lean1: { value: blank() },
    run0: { value: blank() },
    run1: { value: blank() },
    far0: { value: far() },
    far1: { value: far() },
    curl: { value: outline() },
    lace: { value: lace() },
    /** How far it is from the one step to the next. */ part: { value: 0 },
    way: { value: new Vector2(1, 0) },
    /** How far along it the crest is. */ crest: { value: 0 },
    /** The grid's northwest corner and its size, in metres. */ grid: {
      value: new Vector4(b.x0, b.z0, b.nx * CELL, b.nz * CELL),
    },
    size: { value: new Vector2(b.nx, b.nz) },
    sea: { value: b.sea },
    /** How much of it there is, from the still sea to all of it. */ all: { value: 1 },
  };
}
export type Uniforms = ReturnType<typeof uniforms>;
