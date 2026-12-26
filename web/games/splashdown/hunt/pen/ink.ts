// Turns what is seen (plot.ts) into a sketch: lines where there are edges, pencil where it is dark, and a red cross.
import type { World } from '../../../../engine/world.ts';
import { NORMALS } from './boxes.ts';
import { Cross } from './cross.ts';
import type { Aim } from './eye.ts';
import { hatched, rippled, scribbled } from './hatch.ts';
import { noise } from './noise.ts';
import { Paper } from './paper.ts';
import { plot, type Plot } from './plot.ts';
import { LAND, LEAF, SKY, WATER, type Raster } from './raster.ts';

/** A picture, four bytes a dot, clear where the paper has been torn away. */
export type Picture = { w: number; h: number; data: Uint8ClampedArray };

const INK = [52, 38, 34] as const;
const PENCIL = [96, 84, 80] as const;
const RED = [196, 38, 30] as const;

/** Draws one `w` dots by `h`. Each `yield` is a good place to stop for now, and the picture is what it returns. */
export function* sketch(world: World, aim: Aim, w: number, h: number): Generator<void, Picture> {
  const seen = yield* plot(world, aim, w, h);
  yield;
  const lines = yield* findLines(seen.page);
  const dark = yield* findDark(seen);
  return yield* draw(seen, lines, dark);
}

// ---- Where there are edges
/** How strong the edge is where something breaks off, or the ground falls away. `gap` is how far, in metres. */
const breakOf = (gap: number, isLand: boolean) =>
  Math.min(1, 0.62 + gap / 12) * (isLand ? Math.min(1, 0.35 + gap / 6) : 1);
/** Between two sides or two colours of the same sort of thing, `z` metres off. */
function seam({ face, tone, part }: Raster, o: number, p: number, isLand: boolean, z: number) {
  const fade = z < 40 ? 1 : 40 / z;
  if (face[o] !== face[p]) return (isLand ? 0.42 : 0.62) * fade;
  const t = Math.abs(tone[o] - tone[p]);
  if (isLand) return t > 26 ? 0.22 * fade : 0;
  if (t > 22) return Math.min(0.5, 0.18 + t / 260) * fade;
  return part[o] !== part[p] && z < 22 ? 0.12 : 0;
}
/** Between a dot and its neighbour `p`, with `q` the one on its other side: how far it bends or breaks there. */
function edge(page: Raster, o: number, p: number, q: number) {
  const { near, kind } = page;
  const ka = kind[o];
  const kb = kind[p];
  if (ka === SKY && kb === SKY) return 0;
  if (ka === SKY || kb === SKY) return (ka || kb) === WATER ? 0.55 : 1;
  if (ka === WATER && kb === WATER) return 0;
  const za = 1 / near[o];
  const zb = 1 / near[p];
  const z = Math.min(za, zb);
  const gap = Math.abs(za - zb);
  // One over the distance goes evenly across anything flat, so a break in it is an edge.
  const bend = near[q] > 0 ? Math.abs(near[p] - 2 * near[o] + near[q]) * z : 1;
  const isBroken = bend > 0.012 && gap > 0.25 + z * 0.012;
  if (ka === LEAF && kb === LEAF) return isBroken && gap > 1.1 ? 0.75 * Math.min(1, 0.45 + gap / 8) : 0;
  if (isBroken) return breakOf(gap, ka === LAND && kb === LAND);
  if (ka !== kb) return 0.55 * Math.sqrt(z < 40 ? 1 : 40 / z);
  return seam(page, o, p, ka === LAND, z);
}
/** How strong a line there is at each dot. */
function* findLines(page: Raster): Generator<void, Float32Array> {
  const { w, h } = page;
  const lines = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const o = y * w + x;
      const strong = Math.max(edge(page, o, o + 1, o - 1), edge(page, o, o + w, o - w));
      if (strong) lines[o] = strong;
    }
    if (y % 60 === 59) yield;
  }
  return lines;
}

// ---- How dark each spot is
/** Of itself, by its tone. Ground is pale so that what stands on it shows. */
function paleness(kind: number, tone: number) {
  if (kind === LAND) return 0.72 + tone * 0.28;
  return kind === LEAF ? 0.2 + tone * 0.75 : 0.12 + tone * 0.95;
}
function* findDark({ page, eye, sun }: Plot): Generator<void, Float32Array> {
  const { w, h, near, kind, face, tone } = page;
  const { aim, zoom } = eye;
  const dark = new Float32Array(w * h);
  const lit = NORMALS.map(([x, y, z]) => Math.max(0, x * sun.x + y * sun.y + z * sun.z));
  for (let y = 0; y < h; y++) {
    const v = (h / 2 - y - 0.5) / zoom;
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      const k = kind[o];
      if (k === SKY || k === WATER) continue;
      const u = (x + 0.5 - w / 2) / zoom;
      const z = 1 / near[o];
      const f = face[o];
      const [nx, ny, nz] = NORMALS[f];
      const X = aim.x + (eye.fx + eye.rx * u + eye.ux * v) * z + nx * 0.12;
      const Y = aim.y + (eye.fy + eye.uy * v) * z + ny * 0.12;
      const Z = aim.z + (eye.fz + eye.rz * u + eye.uz * v) * z + nz * 0.12;
      const shines = lit[f] > 0 && sun.lights(X, Y, Z) ? 1 : 0;
      const light = 0.42 + 0.3 * (ny * 0.5 + 0.5) + 0.75 * lit[f] * shines;
      // Far things are paler.
      const mist = Math.exp(-Math.max(0, z - 25) / 170);
      dark[o] = Math.max(0, Math.min(1, (1.02 - paleness(k, tone[o] / 255) * light) * (0.35 + 0.65 * mist)));
    }
    if (y % 40 === 39) yield;
  }
  return dark;
}

// ---- On to paper
/** What a buffer has at a place between dots. */
function between(all: Float32Array, w: number, h: number, x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0;
  const u = x - i;
  const v = y - j;
  const o = j * w + i;
  return (all[o] * (1 - u) + all[o + 1] * u) * (1 - v) + (all[o + w] * (1 - u) + all[o + w + 1] * u) * v;
}
/** How much pencil fills a spot in, by what is there. */
function filling(kind: number, x: number, y: number, dark: number, far: number, face: number) {
  if (kind === WATER && far < 260) return rippled(x, y);
  if (kind === LEAF) return scribbled(x, y, dark, far);
  return dark > 0.3 ? hatched(x, y, dark, far, face) : 0;
}
function* draw({ page, eye }: Plot, lines: Float32Array, dark: Float32Array): Generator<void, Picture> {
  const { w, h, near, face, kind } = page;
  const seed = eye.aim.seed % 997;
  const paper = new Paper(w, h, seed);
  const cross = new Cross(eye, seed);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!paper.look(x, y)) continue;
      const o = y * w + x;
      const { cover, grain } = paper;
      let { r, g, b } = paper;
      if (cover > 0) {
        // Nobody draws a straight line without a ruler. The second time round, in pencil, it goes a little differently.
        const jx = x + (noise(x / 46 + seed, y / 46) * 1.7 + noise(x / 11, y / 11 + seed) * 0.5);
        const jy = y + (noise(x / 46, y / 46 + seed + 40) * 1.7 + noise(x / 11 + 90, y / 11) * 0.5);
        const kx = x + noise(x / 60 + 200, y / 60 + seed) * 3.4;
        const ky = y + noise(x / 60 + seed, y / 60 + 300) * 3.4;
        const press = 0.72 + 0.4 * noise(x / 24 + 70, y / 24 + seed);
        const twice = Math.max(between(lines, w, h, jx, jy), 0.62 * between(lines, w, h, jx + 0.8, jy + 0.8));
        const pen = Math.min(1, Math.max(0, twice * 1.5 * press - 0.08));
        const lead =
          between(lines, w, h, kx, ky) *
          0.42 *
          Math.max(0, 0.55 + 0.6 * noise(x / 17, y / 17 + 60)) *
          (0.75 + 0.25 * grain);
        const d = between(dark, w, h, jx, jy);
        const far = near[o] ? 1 / near[o] : 1e9;
        const fill = filling(kind[o], x, y, d, far, face[o]);
        // A thin brown wash where it is dark, then lead, then ink.
        const wash = Math.max(0, d - 0.28) * 0.5 * (0.9 + 0.35 * noise(x / 21 + 11, y / 21));
        r *= 1 - wash * 0.55 * cover;
        g *= 1 - wash * 0.66 * cover;
        b *= 1 - wash * 0.78 * cover;
        const pencil = Math.min(1, lead + fill * 0.55) * cover;
        r += (PENCIL[0] - r) * pencil;
        g += (PENCIL[1] - g) * pencil;
        b += (PENCIL[2] - b) * pencil;
        const line = Math.min(1, pen) * cover * Math.max(0.42, Math.min(1, 1.14 - far / 190));
        const ink = Math.max(line, fill * 0.35 * cover);
        r += (INK[0] - r) * ink;
        g += (INK[1] - g) * ink;
        b += (INK[2] - b) * ink;
      }
      const red = cross.at(x, y) * (0.88 + 0.1 * grain);
      if (red) {
        r += (RED[0] - r) * red;
        g += (RED[1] - g) * red;
        b += (RED[2] - b) * red;
      }
      data[o * 4] = r;
      data[o * 4 + 1] = g;
      data[o * 4 + 2] = b;
      data[o * 4 + 3] = Math.min(1, paper.left) * 255;
    }
    if (y % 12 === 11) yield;
  }
  return { w, h, data };
}
