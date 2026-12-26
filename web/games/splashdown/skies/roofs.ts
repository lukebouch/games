// How high whatever stands on each metre of the island reaches: what rain and snow come down on.
import { LEAVES } from '../../../engine/lamps.ts';
import type { World } from '../../../engine/world.ts';

/** The highest thing over each metre of ground, leaves aside. */
export function roofs(w: World): Float32Array {
  const top = Float32Array.from(w.terrain.h);
  for (const b of w.boxes) {
    if (b.hide || b.axle || b.breeze || b.x1 - b.x0 < 0.6 || b.z1 - b.z0 < 0.6 || LEAVES.has(b.c)) continue;
    const x0 = Math.max(0, Math.round(b.x0) + w.w / 2);
    const x1 = Math.min(w.w, Math.round(b.x1) + w.w / 2);
    const z0 = Math.max(0, Math.round(b.z0) + w.d / 2);
    const z1 = Math.min(w.d, Math.round(b.z1) + w.d / 2);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = z * w.w + x;
        if (b.y1 > top[i]) top[i] = b.y1;
      }
    }
  }
  return top;
}
/** What `top` (roofs) says of a spot, or at the nearest edge if that is off the field. */
export function topAt(w: World, top: Float32Array, x: number, z: number): number {
  const cx = Math.min(w.w - 1, Math.max(0, Math.floor(x + w.w / 2)));
  const cz = Math.min(w.d - 1, Math.max(0, Math.floor(z + w.d / 2)));
  return top[cz * w.w + cx];
}

/** The top of everything the rain could land on, over each metre of ground. */
export class Shelter {
  private readonly top: Float32Array;
  private readonly w: number;
  private readonly d: number;
  constructor(w: World) {
    this.top = roofs(w);
    this.w = w.w;
    this.d = w.d;
  }
  /** Out over the sea, that is the water. */
  at(x: number, z: number) {
    const cx = Math.floor(x + this.w / 2);
    const cz = Math.floor(z + this.d / 2);
    return cx < 0 || cz < 0 || cx >= this.w || cz >= this.d ? 0 : Math.max(0, this.top[cz * this.w + cx]);
  }
}
