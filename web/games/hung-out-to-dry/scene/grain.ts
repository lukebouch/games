// Soft lumps that repeat, for clouds, water and brush strokes.
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
} from 'three';
import { rng } from '../land.ts';

const SIZE = 256;
/** How many lumps across the coarsest layer is. Each after it has twice as many, half as strong. */
const CELLS = 8;
const LAYERS = 5;
/** Between 0 and 1, flat at both ends. */
const smooth = (f: number) => f * f * (3 - 2 * f);

/** How high one layer is at a place in it, whose corners are given and which wraps round. */
function lump(corners: Float32Array, cells: number, x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = smooth(x - i);
  const fy = smooth(y - j);
  const at = (p: number, q: number) => corners[(q % cells) * cells + (p % cells)];
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
}
export function grain(): DataTexture {
  const random = rng(77);
  const pixels = new Uint8Array(SIZE * SIZE);
  const layers = Array.from({ length: LAYERS }, (_, layer) =>
    Float32Array.from({ length: (CELLS << layer) ** 2 }, random),
  );
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let strong = 0.5;
      let sum = 0;
      for (let layer = 0; layer < LAYERS; layer++) {
        const cells = CELLS << layer;
        sum += strong * lump(layers[layer], cells, (x / SIZE) * cells, (y / SIZE) * cells);
        strong *= 0.5;
      }
      pixels[y * SIZE + x] = Math.min(255, sum * 255);
    }
  }
  const tex = new DataTexture(pixels, SIZE, SIZE, RedFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
