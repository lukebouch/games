// Where the land keeps the sun off itself, softly.
import { DataTexture, LinearFilter, RedFormat } from 'three';
import * as land from '../land.ts';
import { clamp } from '../../../kit/math.ts';
import * as look from './look.ts';

/** Nothing on the island is higher than this. */
const HIGHEST = 345;
const FURTHEST = 620;

/** Toward the sun: how far along x and z for each metre over the ground, and how much higher. */
function sunward() {
  const long = Math.hypot(...look.SUN);
  const [x, y, z] = look.SUN.map(n => n / long);
  const flat = Math.hypot(x, z);
  return { x: x / flat, z: z / flat, rise: y / flat };
}
/** Worked out by walking from each place toward the sun. Says now and then how far it has got, from 0 to 1. */
export function* shadow(): Generator<number, DataTexture> {
  const size = land.CELLS;
  const pixels = new Uint8Array(size * size);
  const sun = sunward();
  const across = (i: number) => ((i + 0.5) / size - 0.5) * land.SIZE;
  const lit = (x: number, z: number) => {
    const y = Math.max(0, land.ground(x, z)) + 0.6;
    let light = 1;
    for (let far = 5; far < FURTHEST && light > 0; far *= 1.11) {
      const up = y + far * sun.rise;
      if (up > HIGHEST) break;
      light = Math.min(light, 0.5 + (up - land.ground(x + sun.x * far, z + sun.z * far)) / (far * 0.09 + 2.5));
    }
    return clamp(light, 0, 1);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) pixels[j * size + i] = lit(across(i), across(j)) * 255;
    if (j % 16 === 0) yield j / size;
  }
  const tex = new DataTexture(pixels, size, size, RedFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
