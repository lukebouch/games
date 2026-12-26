// What the cloth of each balloon looks like, out of cubes a good foot across, in the same blocks as the island and as
// the teapot at the balloon meet (visitors/models/balloons.ts).
// Each is a solid thing, told by what colour it is at a spot in it (skin.ts). Only its skin is kept, so from the basket
// you look up into it.
import { hash } from '../../../engine/kit.ts';
import { bear, bee, owl, trout, whale } from './animal-skins.ts';
import type { Design } from './designs.ts';
import { pineapple, strawberry, teapot, toadstool } from './other-skins.ts';
import { chequers, harlequin, patchwork, ranger, starry, sunrise, swirl } from './plain-skins.ts';
import {
  BLUE,
  BROWN,
  CREAM,
  GOLD,
  GREEN,
  INK,
  LIME,
  NAVY,
  ORANGE,
  PINE,
  PINK,
  PLUM,
  RED,
  TEAL,
  WHITE,
  type Skin,
} from './skin.ts';

/** How big a cube is, and how far out the furthest of them may be: to the sides, down and up. */
export const CUBE = 0.4;
const WIDE = 9;
const DEEP = 5.5;
const TALL = 10;
const SKINS: Record<Design, Skin> = {
  sunrise,
  harlequin,
  ranger,
  swirl,
  patchwork,
  starry,
  bee,
  chequers,
  pineapple,
  whale,
  owl,
  teapot,
  trout,
  strawberry,
  toadstool,
  bear,
};

/** The two colours that say which one it is: for its flags, its trimmings and its place on the map. */
export const CLOTHS: Record<Design, readonly [string, string]> = {
  sunrise: [ORANGE, PLUM],
  harlequin: [RED, TEAL],
  ranger: [PINE, GOLD],
  swirl: [BLUE, RED],
  patchwork: [PINK, LIME],
  starry: [NAVY, GOLD],
  bee: [GOLD, INK],
  chequers: [RED, WHITE],
  pineapple: [GOLD, GREEN],
  whale: [BLUE, WHITE],
  owl: [BROWN, GOLD],
  teapot: [PINK, GOLD],
  trout: ['#93ab55', '#ef6f86'],
  strawberry: [RED, LIME],
  toadstool: [RED, CREAM],
  bear: [BROWN, RED],
};
/**
 * The cubes of one, five numbers each: where its middle is from the middle of the cloth, how much of the flame's light
 * gets to it, 0 to 1, and how bright it is next to the rest. Their colours come beside them.
 */
export type Cloth = { n: number; at: Float32Array; colours: string[] };
export const EACH_CUBE = 5;
const made = new Map<string, Cloth>();
export function clothOf(design: Design, cube = CUBE): Cloth {
  const key = design + cube;
  let cloth = made.get(key);
  if (!cloth) made.set(key, (cloth = skinned(SKINS[design], cube)));
  return cloth;
}
/** How much of the flame's light gets to a spot. */
const litAt = (r: number, y: number) =>
  Math.min(1, Math.max(0.25, 1.12 - ((y + 5.2) / 10.8) * 0.72)) * (r > 6.2 ? 0.45 : 1);
/** Fills a grid with it, and keeps those cubes that something of the outside or the inside can be seen of. */
function skinned(skin: Skin, cube: number): Cloth {
  const half = Math.ceil(WIDE / cube);
  const low = -Math.ceil(DEEP / cube);
  const wide = half * 2;
  const layers = Math.ceil(TALL / cube) - low;
  const all = new Array<string | null>(wide * wide * layers).fill(null);
  const cell = (i: number, j: number, k: number) => (j * wide + k) * wide + i;
  const middle = (n: number) => (n + 0.5) * cube;
  const each = (visit: (i: number, j: number, k: number) => void) => {
    for (let j = 0; j < layers; j++) {
      for (let k = 0; k < wide; k++) {
        for (let i = 0; i < wide; i++) visit(i, j, k);
      }
    }
  };
  each((i, j, k) => {
    all[cell(i, j, k)] = skin(middle(i - half), middle(j + low), middle(k - half));
  });
  const has = (i: number, j: number, k: number) =>
    i >= 0 && j >= 0 && k >= 0 && i < wide && k < wide && j < layers && all[cell(i, j, k)] !== null;
  const isInside = (i: number, j: number, k: number) =>
    has(i - 1, j, k) &&
    has(i + 1, j, k) &&
    has(i, j - 1, k) &&
    has(i, j + 1, k) &&
    has(i, j, k - 1) &&
    has(i, j, k + 1);
  const at: number[] = [];
  const colours: string[] = [];
  each((i, j, k) => {
    const colour = all[cell(i, j, k)];
    if (colour === null || isInside(i, j, k)) return;
    const x = middle(i - half);
    const y = middle(j + low);
    const z = middle(k - half);
    const r = Math.hypot(x, z);
    const atMouth = y < -4 && r < 1;
    if (atMouth) return;
    at.push(x, y, z, litAt(r, y), 0.95 + hash(i, j, k) * 0.09);
    colours.push(colour);
  });
  return { n: colours.length, at: Float32Array.from(at), colours };
}
