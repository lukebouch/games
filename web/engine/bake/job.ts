// All that goes into baking one map.
import { countryOf } from '../land/country.ts';
import type { World } from '../world.ts';
import { Faces } from './faces.ts';
import { gridOf } from './grid.ts';
import { MeshOut } from './mesh-out.ts';
import { FINE, QUICK, type Quality } from './quality.ts';
import { Shader } from './shader.ts';
import { sharedFaces } from './shared-faces.ts';
import { Solids } from './solids.ts';
import { ALWAYS, detailOf, trimGrid } from './trim.ts';
import { coveredTo } from './water.ts';

export type Job = {
  w: World;
  quality: Quality;
  /** How soon each box may vanish with distance. */
  detail: Uint8Array;
  solids: Solids;
  shader: Shader;
  faces: Faces;
  /** How high water hides each cell of ground. */
  covered: Float32Array;
  country: ReturnType<typeof countryOf>;
};

/**
 * The smallest power of two from `least` up that holds `vertices`, but no more than 4 million. Room that is never used
 * costs nothing, while a mesh that outgrows its room leaves it behind for the page to tidy up.
 */
export function roomFor(vertices: number, least: number) {
  let room = least;
  while (room < vertices && room < 1 << 22) room <<= 1;
  return room;
}

export function* startJob(w: World, quick: boolean): Generator<void, Job> {
  const quality = quick ? QUICK : FINE;
  const grid = gridOf(w);
  const detail = quick ? Uint8Array.from(w.boxes, detailOf) : new Uint8Array(w.boxes.length).fill(ALWAYS);
  const solids = new Solids(grid, trimGrid(w, grid.yBase, detail), w.boxes.length);
  yield;
  const shader = new Shader(w, quality);
  const shared = yield* sharedFaces(w, detail);
  const out = new MeshOut(roomFor(w.boxes.length * 12 + w.w * w.d, 1 << 15));
  return {
    w,
    quality,
    detail,
    solids,
    shader,
    faces: new Faces(w, quality, solids, shader, shared, out),
    covered: coveredTo(w),
    country: countryOf(w),
  };
}
