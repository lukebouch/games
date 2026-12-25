// People on their way up into the saddle, or down from it, for the moment that takes to look at.
import { still } from '../../../kit/canvas/motion.ts';
import type { Spot } from '../parts.ts';

/** Seconds that it takes, and how high over the straight way they swing their leg, in metres. */
const TAKES = 0.34;
const OVER = 0.3;
/** You, getting down. Everyone else goes by their own id, which for a robot is below 0 too. */
export const DOWN = -1;

export class Swings {
  /** For each, since when, and from how far off. */
  private readonly all = new Map<number, { since: number; x: number; y: number; z: number }>();

  /** They set off from `at`, as seen from `from`. */
  start(id: number, time: number, at: Spot, from: Spot) {
    this.all.set(id, { since: time, x: at.x - from.x, y: at.y - from.y, z: at.z - from.z });
  }
  stop(id: number) {
    this.all.delete(id);
  }
  /** Brings `at` back toward where they set off, `from` where that was measured. False once they are there. */
  bring(id: number, time: number, at: Spot, from: Spot): boolean {
    const s = this.all.get(id);
    const u = !s || still() ? 1 : (time - s.since) / TAKES;
    if (!s || u >= 1) {
      this.all.delete(id);
      return false;
    }
    const k = 1 - u * u * (3 - 2 * u);
    at.x += (from.x + s.x - at.x) * k;
    // Only people going up swing a leg over it.
    at.y += (from.y + s.y - at.y) * k + (id < 0 ? 0 : Math.sin(u * Math.PI) * OVER);
    at.z += (from.z + s.z - at.z) * k;
    return true;
  }
}
