// The island as robots know it: somewhere to stand inside a circle, too.
import { columnAt } from '../../../engine/nav.ts';
import { Ground } from '../../../engine/robots/ground.ts';
import { lieAt } from '../../../engine/world.ts';
import type { Circle } from '../fight/ring.ts';

export class Island extends Ground {
  /**
   * Somewhere to stand about where `b` would be brought in towards the middle of a circle, `k` of the way out from
   * there.
   */
  within(b: { x: number; z: number }, c: Circle, k: number): number {
    const { nav } = this.guide;
    const d = Math.hypot(b.x - c.x, b.z - c.z) || 1;
    const r = Math.min(d, c.r * k);
    for (let i = 0; i < 48; i++) {
      const a = this.rnd() * 6.283;
      const x = c.x + ((b.x - c.x) / d) * r + Math.cos(a) * i * 0.5;
      const z = c.z + ((b.z - c.z) / d) * r + Math.sin(a) * i * 0.5;
      const [from, to] = columnAt(nav, x, z);
      for (let n = from; n < to; n++) if (this.isFit(n) && Math.hypot(nav.x[n] - c.x, nav.z[n] - c.z) < c.r) return n;
    }
    return this.node({ x: c.x, y: lieAt(this.world, c.x, c.z), z: c.z });
  }
  /** Good to stand at: dry, with headroom, and not at an edge. */
  private isFit(node: number) {
    const { good, nav } = this.guide;
    return good[node] && !nav.off[node] && !nav.low[node] && !nav.wet[node];
  }
}
