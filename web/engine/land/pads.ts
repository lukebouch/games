// The level ground that buildings stand on.
import type { Surroundings } from '../surroundings.ts';
import type { Ready } from './features.ts';
import { lerp, smooth } from './noise.ts';

/** What stands on a level pad, and how far round its middle that goes. */
const LEVEL: Partial<Record<Ready['kind'], number>> = {
  farm: 13,
  windmill: 5,
  lighthouse: 8,
  castle: 17,
  'water-tower': 4,
  lodge: 13,
  headframe: 11,
  lookout: 4,
};
/** How far round a pad the land comes back to its own height, and how far nothing grows. */
const SLOPE = 12;
const BARE = 2;

type Pad = { x: number; z: number; r: number; y: number };

function radiusOf(f: Ready, models: Surroundings['models']) {
  if (f.kind === 'landmark') return (models![f.model].pad ?? 0) * (f.scale ?? 1);
  if (f.kind === 'village') return f.r * 0.9;
  return LEVEL[f.kind] ?? 0;
}

export class Pads {
  private list: Pad[] = [];
  private x0 = Infinity;
  private z0 = Infinity;
  private x1 = -Infinity;
  private z1 = -Infinity;

  /** `heightAt` is how high a pad with its middle there stands. */
  constructor(features: Ready[], models: Surroundings['models'], heightAt: (x: number, z: number) => number) {
    for (const f of features) {
      const r = radiusOf(f, models);
      if (!r) continue;
      this.list.push({ x: f.x, z: f.z, r, y: heightAt(f.x, f.z) });
      this.x0 = Math.min(this.x0, f.x - r - SLOPE);
      this.z0 = Math.min(this.z0, f.z - r - SLOPE);
      this.x1 = Math.max(this.x1, f.x + r + SLOPE);
      this.z1 = Math.max(this.z1, f.z + r + SLOPE);
    }
  }

  private near(x: number, z: number) {
    return x >= this.x0 && x <= this.x1 && z >= this.z0 && z <= this.z1;
  }
  /** The height `h` of the land there, once levelled. */
  level(x: number, z: number, h: number) {
    if (!this.near(x, z)) return h;
    const { list } = this;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const q = dx * dx + dz * dz;
      const edge = p.r + SLOPE;
      if (q < edge * edge) h = lerp(p.y, h, smooth(p.r, edge, Math.sqrt(q)));
    }
    return h;
  }
  /** Whether something is built there. */
  covers(x: number, z: number) {
    if (!this.near(x, z)) return false;
    const { list } = this;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < (p.r + BARE) * (p.r + BARE)) return true;
    }
    return false;
  }
}
