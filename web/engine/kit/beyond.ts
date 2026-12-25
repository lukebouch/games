// The fence round a map, and the trees and clouds beyond it.
import type { Surroundings } from '../surroundings.ts';
import type { World } from '../world.ts';
import type { Boxes } from './boxes.ts';
import { C } from './shapes.ts';

type Fence = Surroundings['fence'];

const FENCE: Fence = { post: 1.8, thick: 0.2, rails: [0.6, 1.3], c: C.cream, wood: C.cream };
/** How far apart its posts are. */
const POSTS = 3;
const TREES = 90;
const CLOUDS = 10;
type Chance = (a: number, b: number) => number;
type Backdrop = World['backdrop'];

export function fenceIn(k: Boxes, w: number, d: number, { post, thick, rails, c, wood }: Fence = FENCE) {
  for (const s of [-1, 1]) {
    for (let x = -w / 2; x <= w / 2; x += POSTS) k.deco(0.3, post, 0.3, wood, x, 0, (s * d) / 2);
    for (const y of rails) {
      k.deco(w, thick, 0.12, c, 0, y, (s * d) / 2);
      k.deco(0.12, thick, d, c, (s * w) / 2, y, 0);
    }
    for (let z = -d / 2; z <= d / 2; z += POSTS) k.deco(0.3, post, 0.3, wood, (s * w) / 2, 0, z);
  }
}

export function treesBeyond(w: number, d: number, rnd: Chance) {
  const trees: Backdrop['trees'] = [];
  for (let i = 0; i < TREES; i++) {
    const a = rnd(0, 6.283);
    const r = rnd(1.12, 1.6);
    const x = Math.cos(a) * w * 0.72 * r;
    const z = Math.sin(a) * d * 0.78 * r;
    const k = rnd(1.1, 2.1);
    if (Math.abs(x) > w / 2 + 4 || Math.abs(z) > d / 2 + 4) trees.push({ x, z, k });
  }
  return trees;
}

export function cloudsBeyond(w: number, rnd: Chance) {
  const clouds: Backdrop['clouds'] = [];
  const far = Math.max(85, w * 0.95);
  for (let i = 0; i < CLOUDS; i++) {
    const a = (i + rnd(0, 0.7)) * 0.628;
    clouds.push({ x: Math.cos(a) * far, y: 26 + rnd(0, 12), z: Math.sin(a) * far, k: rnd(1.1, 1.7) });
  }
  return clouds;
}
