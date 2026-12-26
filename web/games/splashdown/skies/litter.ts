// What has come down from the trees and lies under them: autumn leaves, or petals.
import { hash } from '../../../engine/kit.ts';
import type { Box, World } from '../../../engine/world.ts';

/** From no higher than this do they come down on the ground, in metres. */
const DROP = 9;

export class Litter {
  private readonly w: World;
  /** What lies on each metre, or 0: one more than its place in `colours`. */
  private readonly under: Uint16Array;
  private readonly colours: string[] = [];
  private readonly numbers = new Map<string, number>();

  constructor(w: World) {
    this.w = w;
    this.under = new Uint16Array(w.w * w.d);
  }

  /** What lies on a metre of the ground, by its number, if anything does. */
  on(i: number): string | undefined {
    return this.colours[this.under[i] - 1];
  }

  /** Puts some of the colour `c` down under a tree's leaves, and `wide` metres round them. */
  strew(b: Box, c: string, wide: number) {
    const { w: W, d: D, terrain } = this.w;
    const n = this.numberOf(c);
    for (let z = Math.max(0, Math.floor(b.z0 - wide + D / 2)); z < Math.min(D, b.z1 + wide + D / 2); z++) {
      for (let x = Math.max(0, Math.floor(b.x0 - wide + W / 2)); x < Math.min(W, b.x1 + wide + W / 2); x++) {
        const i = z * W + x;
        const h = terrain.h[i];
        if (b.y0 - h < DROP && b.y0 > h && hash(x, z, 411) < 0.72) this.under[i] = n;
      }
    }
  }
  private numberOf(c: string): number {
    let n = this.numbers.get(c);
    if (!n) {
      this.colours.push(c);
      this.numbers.set(c, (n = this.colours.length));
    }
    return n;
  }
}
