// The track the twister leaves: turf torn up in a wandering line right across the island, for the rest of the match. It
// is the same for everyone, however late they come, as it follows from the way the foot went.
import {
  BoxGeometry,
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
} from 'three';
import { rgb } from '../../../kit/three/color.ts';
import { hash } from '../../../engine/kit.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import { newFoot, type Twister } from './wind.ts';

/**
 * The most squares of it there can be, how far to each side of the foot it reaches, in metres, and how high it lies on
 * the ground.
 */
const MOST = 5200;
const REACH = 5.2;
const LIES = 0.035;
/** Ticks between the places along the way that are looked at. */
const EACH = 12;
const EARTH = rgb('#7d5d3e');
const green = new Map<string, boolean>();
/** Whether something grows on ground of that colour: green is most of what there is to it. */
export function grows(cap: string) {
  let is = green.get(cap);
  if (is === undefined) {
    const [r, g, b] = rgb(cap);
    green.set(cap, (is = g > r * 1.08 && g > b * 1.2));
  }
  return is;
}

export class Track {
  readonly mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), lit(new MeshLambertMaterial()), MOST);
  private readonly done = new Set<number>();
  private readonly m = new Matrix4();
  private readonly foot = newFoot();
  private n = 0;
  private t = 0;
  constructor() {
    const n = this.mesh.geometry.getAttribute('position').count;
    const light = new Float32Array(n * 4);
    for (let i = 3; i < light.length; i += 4) light[i] = 1;
    this.mesh.geometry.setAttribute('light', new BufferAttribute(light, 4));
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
  }
  /** Along to where the foot is `t` ticks in. */
  go(w: World, tw: Twister, t: number) {
    const { h, cap } = w.terrain;
    const from = this.n;
    const c = this.mesh.instanceColor!;
    const a = c.array as Float32Array;
    for (let most = 0; this.t < t && most < 400; this.t += EACH, most++) {
      const f = tw.at(this.t, this.foot);
      if (f.force < 0.35 || f.down < 0.9 || f.wet) continue;
      const r = REACH * f.wide * (0.5 + 0.5 * f.force);
      const x0 = Math.floor(f.x - r);
      const z0 = Math.floor(f.z - r);
      for (let z = z0; z <= f.z + r; z++) {
        for (let x = x0; x <= f.x + r; x++) {
          const i = x + w.w / 2;
          const k = z + w.d / 2;
          const o = k * w.w + i;
          const d = Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) / r;
          if (i < 0 || k < 0 || i >= w.w || k >= w.d || d > 1 || this.n >= MOST || h[o] < 0 || this.done.has(o))
            continue;
          // Only what grows is torn up, all of it in the middle and less and less to the sides.
          if (!grows(cap[o]) || hash(i, k, 907) > 1.25 - d * 1.15) {
            if (d < 0.5) this.done.add(o);
            continue;
          }
          this.done.add(o);
          const s = 0.86 + 0.14 * hash(i, k, 908);
          const dark = 0.72 + 0.4 * hash(i, k, 909);
          this.m.makeScale(s, LIES, s).setPosition(x + 0.5, h[o] + LIES / 2, z + 0.5);
          this.mesh.setMatrixAt(this.n, this.m);
          for (let q = 0; q < 3; q++) a[this.n * 3 + q] = EARTH[q] * dark;
          this.n++;
        }
      }
    }
    if (this.n === from) return;
    this.mesh.count = this.n;
    for (const [b, size] of [
      [this.mesh.instanceMatrix, 16],
      [c, 3],
    ] as const) {
      b.clearUpdateRanges();
      b.addUpdateRange(from * size, (this.n - from) * size);
      b.needsUpdate = true;
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshLambertMaterial).dispose();
    this.mesh.dispose();
  }
}
