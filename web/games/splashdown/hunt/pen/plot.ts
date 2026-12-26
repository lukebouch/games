// The island from somewhere on it, before any ink goes on: how near everything is, which way it faces, how light it is
// and what it is.
// It draws from the world's own boxes and ground without the graphics card, a sliver at a time so that no frame waits
// for it, and comes out the same on every device. It knows nothing of hunts, and runs in Node as well.
import type { World } from '../../../../engine/world.ts';
import { drawBoxes, drawOnly, indexOf } from './boxes.ts';
import { Eye, type Aim } from './eye.ts';
import { drawGround, drawSea, drawWater } from './ground.ts';
import type { Raster } from './raster.ts';
import { Sun } from './sun.ts';

/** How far off anything is drawn, in metres. */
const FURTHEST = 460;

export type Plot = { page: Raster; eye: Eye; sun: Sun };
/**
 * What a plot may leave out: `shaded` is false for nothing to be worked out of the sun, `far` is how far off anything
 * is looked at, in metres, and with `only` it is those boxes by themselves, on no ground at all.
 */
type Less = { shaded?: boolean; far?: number; only?: readonly number[] };

/** What is seen from there, `w` dots by `h`. Each `yield` is a good place to stop for now. */
export function* plot(
  world: World,
  aim: Aim,
  w: number,
  h: number,
  { shaded = true, far = FURTHEST, only }: Less = {},
): Generator<void, Plot> {
  const index = yield* indexOf(world);
  const eye = new Eye(aim, w, h, far);
  const sun = new Sun(world, eye, shaded);
  const all = { page: eye.page, eye, sun };
  if (only) {
    drawOnly(world, index, eye, sun, only);
    return all;
  }
  yield* drawBoxes(world, index, eye, sun);
  yield;
  yield* drawGround(world, eye, sun);
  yield;
  drawWater(world, eye);
  drawSea(world, eye);
  yield;
  return all;
}
