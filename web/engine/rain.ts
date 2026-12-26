import { DataTexture, FloatType, RedFormat } from 'three';
import type { World } from './world.ts';

// Both the rain and the wet finish read the same canopy. A roof shields everything below it.
export function canopy(w: World) {
  const width = w.w * 2;
  const height = w.d * 2;
  const top = new Float32Array(width * height);
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) top[z * width + x] = w.terrain.h[(z >> 1) * w.w + (x >> 1)];
  }
  for (const b of w.boxes) {
    if (b.hide || b.axle || b.x1 - b.x0 < 0.45 || b.z1 - b.z0 < 0.45) continue;
    const x0 = Math.max(0, Math.round(2 * b.x0) + w.w);
    const x1 = Math.min(width, Math.round(2 * b.x1) + w.w);
    const z0 = Math.max(0, Math.round(2 * b.z0) + w.d);
    const z1 = Math.min(height, Math.round(2 * b.z1) + w.d);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = z * width + x;
        top[i] = Math.max(top[i], b.y1);
      }
    }
  }
  const tex = new DataTexture(top, width, height, RedFormat, FloatType);
  tex.needsUpdate = true;
  return tex;
}
