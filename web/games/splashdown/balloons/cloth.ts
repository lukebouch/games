// The cloth of a balloon as it is drawn: one mesh of all its cubes (looks.ts), which stay put in it while the whole of
// it leans, turns and comes down, so that nothing is worked out for them but their light and the holes in them.
import {
  BoxGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  type Object3D,
} from 'three';
import { rgb } from '../../../kit/three/color.ts';
import { hash } from '../../../engine/kit.ts';
import { lit } from '../../../engine/shading.ts';
import type { Design } from './designs.ts';
import { CUBE, EACH_CUBE, clothOf, type Cloth } from './looks.ts';
import { cellOf, type Fat } from './told.ts';

/** How big a hole is, and the paint round it, in metres. */
const HOLE = 0.52;
const SPLAT = 1.05;
/** The flame's light through it, for each share of it. */
const WARM = [1.15, 0.78, 0.42] as const;
/** How big the cubes are far off, and from how far, in metres. */
export const COARSE = 1;
export const FAR = 210;

export class Bag {
  readonly mesh: InstancedMesh;
  private cloth: Cloth;
  private light: InstancedBufferAttribute;
  private cube: number;
  private fat: Fat;
  /** Which cubes are drawn, by their place in the mesh. */ private kept: Int32Array;
  /** Where air comes out: x, y, z from the middle of the cloth for each hole. */ readonly holes: number[] = [];
  private was = [9, 9, 9, 9, 9];
  constructor(design: Design, fat: Fat, mat: MeshLambertMaterial, cube = CUBE) {
    this.cube = cube;
    this.fat = fat;
    const c = (this.cloth = clothOf(design, cube));
    const geo = new BoxGeometry(1, 1, 1);
    this.mesh = new InstancedMesh(geo, mat, c.n);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(c.n * 3), 3);
    this.light = new InstancedBufferAttribute(new Float32Array(c.n * 4), 4);
    this.light.setUsage(DynamicDrawUsage);
    geo.setAttribute('light', this.light);
    this.kept = new Int32Array(c.n);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.receiveShadow = true;
    this.paint([], () => '#fff');
    this.mesh.computeBoundingSphere();
  }
  /** Puts the holes in it: whose paint, and where, as told. */
  paint(torn: readonly number[], colour: (id: number) => string) {
    const { at, colours, n } = this.cloth;
    const [fx, fy, fz] = this.fat;
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const k = this.mesh.instanceColor!.array as Float32Array;
    const holes = this.holes;
    const by: string[] = [];
    holes.length = 0;
    for (let h = 0; h < torn.length; h += 2) {
      // Whichever cube lies nearest to that way out from the middle.
      const [a, v] = cellOf(torn[h]);
      const q = Math.sqrt(1 - v * v);
      const u = a + (hash(torn[h], h) - 0.5) * 0.12;
      const x = Math.sin(u) * q;
      const z = Math.cos(u) * q;
      let best = 0;
      let most = -2;
      for (let i = 0; i < n; i++) {
        const o = i * EACH_CUBE;
        const X = at[o] / fx;
        const Y = at[o + 1] / fy;
        const Z = at[o + 2] / fz;
        const d = (X * x + Y * v + Z * z) / Math.sqrt(X * X + Y * Y + Z * Z);
        if (d > most) {
          most = d;
          best = o;
        }
      }
      holes.push(at[best], at[best + 1], at[best + 2]);
      by.push(torn[h + 1] ? colour(torn[h + 1]) : '#26282f');
    }
    let c = 0;
    for (let i = 0; i < n; i++) {
      const o = i * EACH_CUBE;
      const x = at[o];
      const y = at[o + 1];
      const z = at[o + 2];
      let paint = colours[i];
      let gone = false;
      for (let h = 0; h < by.length && !gone; h++) {
        const d = Math.sqrt((x - holes[h * 3]) ** 2 + (y - holes[h * 3 + 1]) ** 2 + (z - holes[h * 3 + 2]) ** 2);
        if (d < HOLE) gone = true;
        else if (d < SPLAT + (hash(i, h) - 0.5) * 0.8) paint = by[h];
      }
      if (gone) continue;
      const p = c * 16;
      const [r, g, b] = rgb(paint);
      const s = at[o + 4];
      m.fill(0, p, p + 16);
      m[p] = m[p + 5] = m[p + 10] = this.cube;
      m[p + 12] = x;
      m[p + 13] = y;
      m[p + 14] = z;
      m[p + 15] = 1;
      k[c * 3] = r * s;
      k[c * 3 + 1] = g * s;
      k[c * 3 + 2] = b * s;
      this.kept[c++] = i;
    }
    this.mesh.count = c;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
    this.was[4] = 9;
  }
  /** The light where it is, and how much of the flame's there is in it, 0 to 1. */
  shine(from: ArrayLike<number>, glow: number) {
    const w = this.was;
    if (
      Math.abs(w[4] - glow) < 0.02 &&
      Math.abs(w[0] - from[0]) + Math.abs(w[1] - from[1]) + Math.abs(w[2] - from[2]) + Math.abs(w[3] - from[3]) < 0.02
    )
      return;
    for (let i = 0; i < 4; i++) w[i] = from[i];
    w[4] = glow;
    const l = this.light.array as Float32Array;
    const { at } = this.cloth;
    for (let c = 0; c < this.mesh.count; c++) {
      const s = at[this.kept[c] * EACH_CUBE + 3] * glow;
      const o = c * 4;
      l[o] = from[0] + s * WARM[0];
      l[o + 1] = from[1] + s * WARM[1];
      l[o + 2] = from[2] + s * WARM[2];
      l[o + 3] = from[3];
    }
    this.light.clearUpdateRanges();
    this.light.addUpdateRange(0, this.mesh.count * 4);
    this.light.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
/** The cloth all of them are made of. */
export const cloth = () => lit(new MeshLambertMaterial());
/** A balloon's cloth near by and far off, of which one is drawn. */
export function bags(
  design: Design,
  fat: Fat,
  mat: MeshLambertMaterial,
  scene: Object3D,
): readonly [near: Bag, far: Bag] {
  const both = [new Bag(design, fat, mat), new Bag(design, fat, mat, COARSE)] as const;
  for (const b of both) {
    b.mesh.visible = false;
    scene.add(b.mesh);
  }
  return both;
}
