// The light on treasure: what leaks out of a chest, pours out of one as it opens, and glints off what is under water.
import type { Stage } from '../parts.ts';
import { Glow } from './glow.ts';

export const GOLD = '#ffd75a';
export const WARM = '#ffedb0';
/** How many specks drift up from something, how wide round it and how high. */
type Motes = { n: number; wide: number; high: number };

export class Shine {
  readonly glow: Glow;
  private readonly field: Stage['field'];
  constructor(field: Stage['field']) {
    this.field = field;
    this.glow = new Glow(field);
  }
  /**
   * A round flare turned to whoever looks, `behind` metres further off, so that what it is round stands out against it.
   */
  flare(x: number, y: number, z: number, size: number, c: string, behind = 0) {
    const eye = this.field.cam.position;
    const dx = eye.x - x;
    const dy = eye.y - y;
    const dz = eye.z - z;
    this.glow.pools.rig
      .reset()
      .move(x, y, z)
      .ry(Math.atan2(dx, dz))
      .rx(-Math.atan2(dy, Math.hypot(dx, dz)))
      .box(size, size, 0.002, c, 0, 0, -behind);
  }
  /** Specks of gold, or bubbles under water, that drift up from round something and are gone. */
  motes(x: number, y: number, z: number, now: number, c: string, { n, wide, high }: Motes) {
    const { rig } = this.field.things;
    for (let i = 0; i < n; i++) {
      const u = (now * (0.22 + 0.05 * (i % 3)) + i * 0.618) % 1;
      const a = i * 2.4 + now * 0.3;
      const size = 0.07 * Math.sin(u * Math.PI);
      rig
        .reset()
        .move(x + Math.cos(a) * wide, y + u * high, z + Math.sin(a) * wide)
        .ry(a * 3)
        .rz(a)
        .box(size, size, size, c);
    }
  }
}
