// The land, its trees and the sea round it, worked out once and kept for rematches.
import {
  BufferGeometry,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Mesh,
  RedFormat,
  type InstancedMesh,
  type Scene,
  type Vector3,
} from 'three';
import * as land from '../land.ts';
import { FINE, groundPaint } from './groundpaint.ts';
import { Marks } from './grounds.ts';
import { Woods, planted } from './pines.ts';
import { sea } from './sea.ts';
import { shadow } from './shadow.ts';
import { TILES, surveyed, tile, type Tile } from './tile.ts';

export type Built = {
  tiles: Tile[];
  trees: Float32Array;
  heights: DataTexture;
  shade: DataTexture;
  marks: Marks;
};
let built: Built | null = null;

/** A step that says how far it has got from 0 to 1, as so much of the whole: `share` of it, after `before`. */
function* part<T>(step: Generator<number, T>, before: number, share: number): Generator<number, T> {
  for (;;) {
    const { done, value } = step.next();
    if (done) return value;
    yield before + share * value;
  }
}
function* tiles(): Generator<number, Tile[]> {
  const all: Tile[] = [];
  for (let row = 0; row < TILES; row++) {
    for (let column = 0; column < TILES; column++) {
      const lie = surveyed(column, row);
      yield (row * TILES + column) / TILES / TILES;
      if (lie) all.push(tile(lie));
    }
  }
  return all;
}
/** How high the ground is, for the sea to know where it is shallow. */
function depths() {
  const size = 400;
  const pixels = new Uint16Array(size * size);
  const across = (i: number) => ((i + 0.5) / size - 0.5) * land.SIZE;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) pixels[j * size + i] = DataUtils.toHalfFloat(land.ground(across(i), across(j)));
  }
  const tex = new DataTexture(pixels, size, size, RedFormat, HalfFloatType);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
/**
 * Works out the ground, its light and where the trees are, a little at a time. Says how far it has got. Kept for
 * rematches.
 */
export function* build(): Generator<number, Built> {
  if (built) return built;
  const ground = yield* part(tiles(), 0, 0.7);
  const shade = yield* part(shadow(), 0.75, 0.15);
  const marks = new Marks();
  const trees = yield* part(planted(marks), 0.9, 0.07);
  const heights = depths();
  yield 0.97;
  return (built = { tiles: ground, trees, heights, shade, marks });
}

/** All of it in a scene. */
export class Island {
  private ground: { mesh: Mesh; tile: Tile }[] = [];
  private woods: Woods;
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, island: Built, noise: DataTexture, time: { value: number }) {
    const paint = groundPaint(island.shade, island.marks.tex, noise, time);
    this.trash.push(paint);
    for (const tile of island.tiles) {
      const shape = new BufferGeometry();
      for (const k of ['position', 'normal', 'plain', 'plainly'] as const)
        shape.setAttribute(k, tile.geo.attributes[k]);
      shape.boundingSphere = tile.geo.boundingSphere;
      shape.setIndex(tile.rough);
      const mesh = new Mesh(shape, paint);
      mesh.receiveShadow = true;
      this.ground.push({ mesh, tile });
      scene.add(mesh);
      this.trash.push(shape);
    }
    this.woods = new Woods(scene, island.trees, island.shade, time);
    const water = sea(island.heights, noise, time);
    scene.add(water);
    this.trash.push(this.woods, water.geometry, water.material);
  }
  /** What may be out of sight at first. */
  get trees(): readonly InstancedMesh[] {
    return this.woods.all;
  }
  /** Finer nearer the camera. */
  update(eye: Vector3) {
    for (const { mesh, tile } of this.ground) {
      const want = tile.box.distanceToPoint(eye) < FINE ? tile.fine : tile.rough;
      if (mesh.geometry.index !== want) mesh.geometry.setIndex(want);
    }
    this.woods.update(eye);
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
