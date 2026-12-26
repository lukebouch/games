// The red cross on a sketch: two strokes of a brush, laid on the ground as far as the eye goes, but never too flat or
// too small to see.
import type { Eye } from './eye.ts';
import { noise } from './noise.ts';

const FLAT = 0.56;

/** One stroke: fat where the brush was set down, thinner and drier where it was lifted. */
class Stroke {
  private readonly ax: number;
  private readonly ay: number;
  private readonly dx: number;
  private readonly dy: number;
  private readonly long: number;
  private readonly wide: number;
  private readonly seed: number;
  constructor(from: readonly [number, number], to: readonly [number, number], wide: number, seed: number) {
    [this.ax, this.ay] = from;
    this.dx = to[0] - this.ax;
    this.dy = to[1] - this.ay;
    this.long = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
    this.wide = wide;
    this.seed = seed;
  }
  /** How much red there is on a dot, 0 to 1. */
  at(x: number, y: number) {
    const { ax, ay, dx, dy, long, seed } = this;
    const t = ((x - ax) * dx + (y - ay) * dy) / long;
    const side = ((x - ax) * dy - (y - ay) * dx) / long + Math.sin((t / long) * 3 + seed) * long * 0.02;
    let past = 0;
    if (t < 0) past = -t;
    else if (t > long) past = t - long;
    const u = Math.max(0, Math.min(1, t / long));
    const wide = this.wide * (1.12 - 0.42 * u + 0.16 * noise(u * 7 + seed, seed * 3));
    const d = Math.sqrt(past * past * 1.3 + side * side);
    if (d > wide + 1) return 0;
    const dry = u > 0.62 && noise(side * 0.9 + seed * 7, u * 5) > 1.15 - (u - 0.62) * 1.9 ? 0.25 : 1;
    return Math.max(0, Math.min(1, wide - d + 0.5)) * dry;
  }
}

export class Cross {
  private readonly x: number;
  private readonly y: number;
  private readonly size: number;
  private readonly down: Stroke;
  private readonly up: Stroke;
  constructor(eye: Eye, seed: number) {
    const { aim, zoom } = eye;
    const { w, h } = eye.page;
    const dx = aim.cross.x - aim.x;
    const dy = aim.cross.y - aim.y;
    const dz = aim.cross.z - aim.z;
    const far = dx * eye.fx + dy * eye.fy + dz * eye.fz;
    const x = w / 2 + ((dx * eye.rx + dz * eye.rz) / far) * zoom;
    const y = h / 2 - ((dx * eye.ux + dy * eye.uy + dz * eye.uz) / far) * zoom;
    const size = Math.max(w * 0.036, Math.min(w * 0.07, (1.5 / far) * zoom));
    const wide = w * 0.0098;
    this.x = x;
    this.y = y;
    this.size = size;
    this.down = new Stroke([x - size, y - size * FLAT], [x + size * 1.04, y + size * FLAT * 1.08], wide, 1 + seed);
    this.up = new Stroke([x + size * 0.97, y - size * FLAT * 1.1], [x - size * 1.02, y + size * FLAT], wide, 4 + seed);
  }
  at(x: number, y: number) {
    if (Math.abs(x - this.x) > this.size * 1.4 || Math.abs(y - this.y) > this.size) return 0;
    return Math.max(this.down.at(x, y), this.up.at(x, y));
  }
}
