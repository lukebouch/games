// Boxes, which everything on a map is made of.
import type { Bounds, Box } from '../world.ts';
import type { KitOptions } from './options.ts';
import { type Axis, cut, type Flags, type Rect } from './shapes.ts';

export class Boxes {
  readonly o: KitOptions;
  readonly boxes: Box[] = [];
  protected panels: Bounds[] = [];
  protected readonly w: number;
  protected readonly d: number;

  constructor(o: KitOptions) {
    if (o.w % 2 || o.d % 2) throw new Error('A map must be an even number of metres each way');
    this.o = o;
    this.w = o.w;
    this.d = o.d;
  }

  box(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}): Box {
    const b: Box = { x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, c, ...f };
    this.boxes.push(b);
    return b;
  }
  /** Decoration. */
  deco(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { deco: true, ...f });
  }
  /** Leaves to walk into and hide in. */
  veil(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { deco: true, veil: true, ...f });
  }
  /** Solid, but nobody is meant to be on top of it. */
  off(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { off: true, ...f });
  }
  /** A box by its corners. */
  span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, f: Flags = {}) {
    const b: Box = { x0, y0, z0, x1, y1, z1, c, ...f };
    this.boxes.push(b);
    return b;
  }
  /** Unseen, and only stops players. */
  barrier(w: number, h: number, d: number, x: number, y: number, z: number) {
    return this.off(w, h, d, '#fff', x, y, z, { hide: true, see: true });
  }
  /** A floor with its surface at y, with holes. */
  slab(r: Rect, y: number, c: string, holes: Rect[] = [], t = 0.2, flags: Flags = {}) {
    const panel = holes.length ? { x0: r[0], z0: r[1], x1: r[2], z1: r[3], y0: y - t, y1: y } : undefined;
    if (panel) this.panels.push(panel);
    for (const [x0, z0, x1, z1] of cut(r, holes)) this.span(x0, y - t, z0, x1, y, z1, c, { ...flags, panel });
  }
  /** A box `t` thick and `l` long running along an axis. */
  protected bar(ax: Axis, l: number, h: number, t: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return ax === 'x' ? this.box(l, h, t, c, x, y, z, f) : this.box(t, h, l, c, x, y, z, f);
  }
}
