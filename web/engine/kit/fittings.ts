// What people get about by, and the lamps they see by.
import type { Ladder, Lamp, Lift } from '../world.ts';
import { Ground } from './ground.ts';
import { type Axis, C, type Flags, lay, offset, OUT, type RailGap, type Rect, RISE, RUN, type Side } from './shapes.ts';

export class Fittings extends Ground {
  readonly ladders: Ladder[] = [];
  readonly lifts: Lift[] = [];
  readonly lamps: Lamp[] = [];

  /**
   * n solid steps climbing towards dir. x, z is the middle of the lowest. Step up to n * rise. Keep rise at most 0.55.
   */
  stairs(x: number, y: number, z: number, w: number, n: number, dir: Side, c = C.wood, rise = RISE, run = RUN) {
    const [i, j] = OUT[dir];
    for (let k = 0; k < n; k++) this.bar(i ? 'x' : 'z', run, rise * (k + 1), w, c, x + i * k * run, y, z + j * k * run);
  }
  /**
   * Rungs at x, z from y0 up to a floor at y1, standing out to a side of the thing they climb. Set x, z at the edge of
   * the upper floor, which must begin right behind. Anything in front of them up to y1 + 1.8 must be clear, and any
   * railing must have a gap at least 1.2 wide.
   */
  ladder(x: number, z: number, y0: number, y1: number, out: Side, c = C.cream) {
    const [i, j] = OUT[out];
    const ax: Axis = i ? 'z' : 'x';
    const t = 0.1;
    const px = x + i * t;
    const pz = z + j * t;
    this.bar(ax, 1, y1 - y0, t, C.dark, x + (i * t) / 2, y0, z + (j * t) / 2);
    for (let y = y0 + 0.4; y < y1; y += 0.5)
      this.bar(ax, 1, 0.1, 0.08, c, px + i * 0.04, y, pz + j * 0.04, { deco: true });
    const dw = i ? 0.15 : 0.5;
    const dd = j ? 0.15 : 0.5;
    const cx = px + i * 0.15;
    const cz = pz + j * 0.15;
    this.ladders.push({ x0: cx - dw, y0, z0: cz - dd, x1: cx + dw, y1, z1: cz + dd, nx: i, nz: j });
  }
  /**
   * An elevator shaft from x0, z0 to x1, z1, stopping at those floors, lowest first. Build the shaft round it and leave
   * it empty.
   */
  lift(x0: number, z0: number, x1: number, z1: number, stops: number[]) {
    this.lifts.push({ x0, z0, x1, z1, stops: [...stops].sort((a, b) => a - b) });
  }
  /** A railing along an axis. Gaps are middle and width, from the railing's own middle. */
  rail(
    ax: Axis,
    x: number,
    y: number,
    z: number,
    l: number,
    gaps: [at: number, w: number][] = [],
    h = 0.7,
    c: string = C.dark,
    t = 0.16,
  ) {
    let a = -l / 2;
    for (const [at, w] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[l, l]])) {
      const b = Math.min(l / 2, at - w / 2);
      if (b - a > 0.02) {
        const [px, pz] = offset(ax, x, z, (a + b) / 2);
        this.bar(ax, b - a, h, t, c, px, y, pz, { off: true });
      }
      a = Math.max(a, at + w / 2);
    }
  }
  /** A railing round a rectangle. Gaps name a side, the middle along it, and a width. */
  railing([x0, z0, x1, z1]: Rect, y: number, gaps: RailGap[] = [], h = 0.7, c: string = C.dark, t = 0.16) {
    const of = (s: Side): [number, number][] => gaps.filter(g => g[0] === s).map(g => [g[1], g[2]]);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    this.rail('x', cx, y, z0 + t / 2, x1 - x0, of('n'), h, c, t);
    this.rail('x', cx, y, z1 - t / 2, x1 - x0, of('s'), h, c, t);
    this.rail('z', x0 + t / 2, y, cz, z1 - z0 - t * 2, of('w'), h, c, t);
    this.rail('z', x1 - t / 2, y, cz, z1 - z0 - t * 2, of('e'), h, c, t);
  }
  /** Flat planks with a railing on both sides. `y` is the surface. */
  bridge(ax: Axis, x: number, y: number, z: number, l: number, w = 2.4, c = C.wood) {
    this.bar(ax, l, 0.3, w, c, x, y - 0.3, z);
    for (const s of [-1, 1]) {
      const [px, pz] = offset(ax, x, z, 0, s * (w / 2 - 0.08));
      this.bar(ax, l, 0.7, 0.16, C.dark, px, y, pz, { off: true });
    }
  }
  /** Sagging planks from u = a to b along an axis, at v across it. `y` is the surface at both ends. */
  rope(ax: Axis, v: number, a: number, b: number, y: number, sag = 0.5, w = 1.4) {
    const n = Math.ceil((b - a) / 0.8);
    const p = (b - a) / n;
    const at = (t: number) => y - sag * Math.sin(t * Math.PI);
    const put = (u: number, across: number, l: number, h: number, t: number, c: string, up: number, f: Flags) => {
      const [x, z] = lay(ax, u, v + across);
      this.bar(ax, l, h, t, c, x, up, z, f);
    };
    for (let i = 0; i < n; i++) {
      const u = a + (i + 0.5) * p;
      const h = at((i + 0.5) / n);
      put(u, 0, p - 0.16, 0.15, w, C.wood, h - 0.15, {});
      // Unseen filling, so feet don't catch in the gaps.
      put(u, 0, p, 0.12, w, C.wood, h - 0.14, { hide: true, see: true });
      // Join at the ends of each span, not the centres of the stepped planks.
      const left = at(i / n);
      const right = at((i + 1) / n);
      const rise = right - left;
      const l = Math.hypot(p, rise) + 0.02;
      const angle = Math.atan2(rise, p);
      const slope = ax === 'x' ? { rz: angle } : { rx: -angle };
      for (const s of [-1, 1]) {
        const edge = (s * w) / 2;
        const mid = (left + right) / 2;
        put(u, edge, l, 0.08, 0.08, C.cream, mid + 0.75, { deco: true, ...slope });
        put(u, edge, 0.07, mid - h + 0.87, 0.07, C.cream, h - 0.08, { deco: true });
        put(u, edge - s * 0.08, l, 0.09, 0.09, C.dark, mid - 0.18, { deco: true, ...slope });
      }
    }
    for (const end of [a, b]) {
      for (const s of [-1, 1]) {
        put(end, (s * w) / 2, 0.2, 1.22, 0.2, C.dark, y - 0.25, { deco: true });
        put(end, (s * w) / 2, 0.23, 0.13, 0.23, C.cream, y + 0.72, { deco: true });
      }
    }
  }

  lamp(x: number, y: number, z: number, i = 9) {
    this.deco(0.4, 0.2, 0.4, '#fff0b0', x, y, z, { glow: true });
    this.lamps.push({ x, y: y - 0.3, z, i });
  }
  /** A lantern hanging in the air, its light in the middle. It hangs there by day too, but gives no light. */
  lantern(x: number, y: number, z: number, i = 5) {
    this.deco(0.22, 0.28, 0.22, '#ffd98a', x, y - 0.14, z, { glow: true });
    this.deco(0.32, 0.08, 0.32, C.ink, x, y + 0.14, z);
    this.deco(0.32, 0.06, 0.32, C.ink, x, y - 0.2, z);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) this.deco(0.04, 0.28, 0.04, C.ink, x + a * 0.12, y - 0.14, z + b * 0.12);
    }
    this.lamps.push({ x, y, z, i, night: true });
  }
  /**
   * A lantern on a bracket, out from a wall that faces a side. x, z is on the wall, and y the middle of the lantern.
   */
  bracket(x: number, y: number, z: number, out: Side) {
    const [i, j] = OUT[out];
    const ax: Axis = i ? 'x' : 'z';
    this.bar(ax, 0.5, 0.07, 0.07, C.ink, x + i * 0.25, y + 0.32, z + j * 0.25, { deco: true });
    this.deco(0.05, 0.12, 0.05, C.ink, x + i * 0.42, y + 0.22, z + j * 0.42);
    this.lantern(x + i * 0.42, y, z + j * 0.42);
  }
  /** A lantern hung from something above, whose underside is at `top`. */
  hang(x: number, top: number, z: number, drop = 0.5) {
    this.deco(0.05, drop - 0.2, 0.05, C.ink, x, top - drop + 0.2, z);
    this.lantern(x, top - drop, z);
  }
  /** A lantern on a post, hanging out to a side. */
  post(x: number, z: number, out: Side = 's', y = this.floor(x, z)) {
    this.footing(0.18, 2.75, 0.18, C.dark, x, y, z);
    const [i, j] = OUT[out];
    this.bracket(x + i * 0.09, y + 2.3, z + j * 0.09, out);
  }
}
