// Snow on whatever stands about the island: white tops, and on roofs and trees a heap that hangs over the edges.
import { hash } from '../../../engine/kit.ts';
import type { Box, World } from '../../../engine/world.ts';
import { SNOW } from './colours.ts';
import { topAt } from './roofs.ts';

/** How far under the highest thing there a box's top may be and still be out in the open, in metres. */
const OPEN = 0.12;
/** How much of a heap hangs over each edge, and how thick a thin one is, on trees and on roofs. */
const TREE = { least: 0.7, out: 0.13, thick: 0.12 };
const ROOF = { least: 1.2, out: 0.07, thick: 0.1 };

export class Snow {
  /**
   * What lies thick: it hangs over the edges, where it shows from below. It comes after all the rest, so that every box
   * keeps its number.
   */
  readonly heaped: Box[] = [];
  private readonly w: World;
  private readonly white: number;
  private readonly roof: Float32Array;

  /** `white` is as in Day, and `roof` the highest thing over each metre (roofs). */
  constructor(w: World, white: number, roof: Float32Array) {
    this.w = w;
    this.white = white;
    this.roof = roof;
  }

  /** `q` with snow on it if any lies there: what the day has made of `b`, the level's box `i`. */
  settle(b: Box, q: Box, i: number): Box {
    if (b.glow || b.axle || q.top || !this.lies(b, i)) return q;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    const top = hash(Math.floor(x / 5), Math.floor(z / 5), 425) < 0.5 ? SNOW : '#e9f0f9';
    this.heap(b, top);
    return { ...q, top };
  }
  /** In a thin snowfall only what is high up or well out in the open is white. */
  private lies(b: Box, i: number): boolean {
    return (
      Math.min(b.x1 - b.x0, b.z1 - b.z0) > 0.07 &&
      b.y1 > 0.35 &&
      hash(i, 5, 424) < 0.35 + 0.75 * this.white &&
      (this.isOpen(b, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) || this.isShoulder(b))
    );
  }
  private isOpen(b: Box, x: number, z: number): boolean {
    return b.y1 >= topAt(this.w, this.roof, x, z) - OPEN;
  }
  /** A tier of leaves under a smaller one has its middle covered, and still catches snow all round. */
  private isShoulder(b: Box): boolean {
    if (!b.breeze || b.x1 - b.x0 <= 2 || b.z1 - b.z0 <= 2) return false;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    const sides =
      +this.isOpen(b, b.x0 + 0.4, z) +
      +this.isOpen(b, b.x1 - 0.4, z) +
      +this.isOpen(b, x, b.z0 + 0.4) +
      +this.isOpen(b, x, b.z1 - 0.4);
    return sides > 1;
  }
  /** Only on treetops and roofs that nobody can stand on, so it hides no paint. */
  private heap(b: Box, c: string) {
    const { least, out, thick } = b.breeze ? TREE : ROOF;
    if (!b.off || b.rx || b.ry || b.rz || Math.min(b.x1 - b.x0, b.z1 - b.z0) <= least) return;
    const sway = typeof b.breeze === 'object' ? b.breeze[1] : b.breeze;
    this.heaped.push({
      x0: b.x0 - out,
      x1: b.x1 + out,
      z0: b.z0 - out,
      z1: b.z1 + out,
      y0: b.y1 - 0.05,
      y1: b.y1 + (thick + 0.1 * this.white),
      c,
      deco: true,
      ...(sway ? { breeze: sway } : {}),
    });
  }
}
