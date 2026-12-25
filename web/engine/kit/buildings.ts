// Buildings to walk into and climb.
import type { HouseOptions } from './options.ts';
import { Props } from './props.ts';
import {
  type Axis,
  C,
  cut,
  door,
  FACING,
  FLOOR,
  offset,
  type Opening,
  OUT,
  type RailGap,
  type Rect,
  RUN,
  type Side,
  STAIR_L,
  STAIR_W,
  win,
} from './shapes.ts';

const SIDES = ['n', 's', 'e', 'w'] as const;
/** A house being built: its middle, its size, and the inside of its walls. */
type Plan = { x: number; z: number; w: number; d: number; inside: Rect; colour: string };
/** The openings in each side of a storey. */
type Openings = Record<Side, Opening[]>;

/** The openings of storey `f`: by default doors north and south, windows east and west, and windows above whatever is below. */
function openings(f: number, o: HouseOptions): Openings {
  const ground: Openings = { n: o.n ?? [door()], s: o.s ?? [door()], e: o.e ?? [win()], w: o.w ?? [win()] };
  if (!f) return ground;
  const above = (s: Side) => o.up?.[s] ?? ground[s].map(([at]) => win(at));
  return { n: above('n'), s: above('s'), e: above('e'), w: above('w') };
}

export class Buildings extends Props {
  /** A wall along an axis with openings, which get a lintel and a sill. */
  wall(
    ax: Axis,
    x: number,
    z: number,
    l: number,
    h: number,
    ops: Opening[] = [],
    c = C.cream,
    y = 0,
    t = 0.4,
    trim: string = C.cream,
  ) {
    const dx = (ax === 'x' ? l : t) / 2;
    const dz = (ax === 'x' ? t : l) / 2;
    const panel = ops.length ? { x0: x - dx, z0: z - dz, x1: x + dx, z1: z + dz, y0: y, y1: y + h } : undefined;
    if (panel) this.panels.push(panel);
    const part = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return;
      const [px, pz] = offset(ax, x, z, (a + b) / 2);
      this.bar(ax, b - a, y1 - y0, t, c, px, y + y0, pz, { off: true, panel });
    };
    let a = -l / 2;
    for (const [at, w, y0, y1] of [...ops].sort((q, r) => q[0] - r[0])) {
      part(a, at - w / 2, 0, h);
      part(at - w / 2, at + w / 2, 0, y0);
      part(at - w / 2, at + w / 2, y1, h);
      a = at + w / 2;
      const [mx, mz] = offset(ax, x, z, at);
      const ledge = (up: number) => this.bar(ax, w + 0.3, 0.16, t + 0.14, trim, mx, y + up, mz, { deco: true });
      if (y1 < h) ledge(y1 - 0.01);
      if (y0) ledge(y0 - 0.15);
      // Return the trim around the reveal, keeping the opening its full width.
      for (const sign of [-1, 1]) {
        const u = at + sign * (w / 2 + 0.055);
        if (Math.abs(u) + 0.055 > l / 2 || ops.some(o => Math.abs(u - o[0]) < o[1] / 2 + 0.054)) continue;
        const [ux, uz] = offset(ax, x, z, u);
        this.bar(ax, 0.11, y1 - y0, t + 0.08, trim, ux, y + y0, uz, { deco: true });
      }
    }
    part(a, l / 2, 0, h);
  }
  /**
   * A building to walk into. Storeys above, and flat roofs, have stairs up through a hole in the floor. Returns the
   * height of its top.
   */
  house(x: number, z: number, w: number, d: number, o: HouseOptions = {}): number {
    const { y: base = 0, fl = 1, c = C.cream, r = 'gable', rc = C.red, inner = true, floor = C.wood, gaps = [] } = o;
    const inside: Rect = [x - w / 2 + 0.4, z - d / 2 + 0.4, x + w / 2 - 0.4, z + d / 2 - 0.4];
    const outside: Rect = [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
    const plan: Plan = { x, z, w, d, inside, colour: c };
    this.deco(w - 0.8, 0.04, d - 0.8, C.floor, x, base, z);
    let stairs: Side | undefined;
    for (let f = 0; f < fl; f++) {
      const y = base + f * FLOOR;
      const last = f === fl - 1;
      const flat = last && r === 'flat';
      const ops = openings(f, o);
      this.storey(plan, ops, y, flat ? FLOOR - 0.3 : FLOOR);
      this.lanterns(plan, ops, y);
      const holes: Rect[] = [];
      if (!last || (flat && !o.noHatch)) {
        stairs = stairSide(plan, ops, f ? undefined : o.stair, stairs);
        holes.push(this.flight(stairs, inside, y));
      }
      if (f === 0 && inner && Math.min(w, d) > 5) {
        const [i, j] = [stairs === 'e' ? -1 : 1, stairs === 'n' ? 1 : -1];
        this.crate(x + i * (w / 2 - 1.1), z + j * (d / 2 - 1.1), 1.1, base);
      }
      if (!last) this.slab(inside, y + FLOOR, floor, holes, 0.2);
      if (flat) {
        this.slab(outside, y + FLOOR, o.deck ?? floor, holes, 0.3);
        this.railing(outside, y + FLOOR, gaps, o.parapet ?? 0.8, c, 0.3);
      }
    }
    const top = base + fl * FLOOR;
    if (r === 'gable') this.gable(plan, top, rc);
    return top;
  }
  /** One storey's walls, and the posts at their corners. */
  private storey({ x, z, w, d, colour }: Plan, ops: Openings, y: number, h: number) {
    this.wall('x', x, z - d / 2 + 0.2, w, h, ops.n, colour, y);
    this.wall('x', x, z + d / 2 - 0.2, w, h, ops.s, colour, y);
    this.wall('z', x - w / 2 + 0.2, z, d - 0.8, h, ops.w, colour, y);
    this.wall('z', x + w / 2 - 0.2, z, d - 0.8, h, ops.e, colour, y);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) this.deco(0.5, h, 0.5, C.dark, x + i * (w / 2 - 0.2), y, z + j * (d / 2 - 0.2));
    }
  }
  /** A lantern by the first door of each side, where there is wall for one and no window. */
  private lanterns({ x, z, w, d }: Plan, ops: Openings, y: number) {
    for (const s of SIDES) {
      const doorway = ops[s].find(o => o[2] === 0);
      if (!doorway) continue;
      const half = (s === 'n' || s === 's' ? w : d) / 2;
      const spot = [1, -1]
        .map(i => doorway[0] + i * (doorway[1] / 2 + 0.4))
        .find(
          u => Math.abs(u) < half - 0.3 && !ops[s].some(o => o !== doorway && Math.abs(u - o[0]) < o[1] / 2 + 0.15),
        );
      if (spot === undefined) continue;
      const [i, j] = OUT[s];
      this.bracket(x + (i ? (i * w) / 2 : spot), y + 2, z + (j ? (j * d) / 2 : spot), s);
    }
  }
  /** A stepped roof with its ridge along the longer side, standing on walls that end at `y`. */
  private gable(plan: Plan, y: number, tiles: string) {
    const { x, z, w, d } = plan;
    const alongX = w > d;
    // A wooden fascia under the overhang, with exposed joists inside.
    for (const s of [-1, 1]) {
      this.deco(w + 0.64, 0.16, 0.34, C.trunk, x, y - 0.14, z + s * (d / 2 + 0.15));
      this.deco(0.34, 0.16, d - 0.04, C.trunk, x + s * (w / 2 + 0.15), y - 0.14, z);
      this.deco(0.19, 0.18, d - 0.8, C.dark, x + (s * w) / 4, y - 0.2, z);
      this.gableEnd(plan, y, s);
    }
    this.bar(alongX ? 'x' : 'z', Math.max(w, d) + 0.94, 0.22, 0.46, tiles, x, y + 2.5, z, { deco: true });
    for (let i = 0; i < 5; i++) {
      const k = 1 - i * 0.2;
      const width = alongX ? w + 0.8 : (w + 1) * k;
      const depth = alongX ? (d + 1) * k : d + 0.8;
      this.off(width, 0.55, depth, tiles, x, y + i * 0.5, z);
    }
  }
  /** Faces a gable end in the wall colour, leaving one step of tile around the edge, with a shutter in the middle. */
  private gableEnd({ x, z, w, d, colour }: Plan, y: number, s: number) {
    const ridge: Axis = w > d ? 'x' : 'z';
    const across: Axis = w > d ? 'z' : 'x';
    const span = Math.min(w, d) + 1;
    const [px, pz] = offset(ridge, x, z, s * (Math.max(w, d) / 2 + 0.4));
    const panel = (length: number, bottom: number, height: number, depth: number, c: string) =>
      this.bar(across, length, height, depth, c, px, y + bottom, pz, { deco: true });
    for (let i = 0; i < 4; i++) panel((span * (4 - i)) / 5, i * 0.5, 0.5, 0.08, colour);
    panel(span * 0.8, 0, 0.14, 0.14, C.trunk);
    panel(1, 0.52, 0.84, 0.16, C.trunk);
    for (const bottom of [0.64, 0.88, 1.12]) panel(0.78, bottom, 0.12, 0.22, C.wood);
  }
  /** Stairs up one storey along a wall inside a room. Returns the hole to leave in the floor above. */
  flight(s: Side, [x0, z0, x1, z1]: Rect, y: number, c: string = C.floor): Rect {
    const along = s === 'e' || s === 'w';
    const m = along ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const v = { w: x0, e: x1, n: z0, s: z1 }[s] + (s === 'w' || s === 'n' ? STAIR_W / 2 : -STAIR_W / 2);
    if (along) this.stairs(v, y, m + STAIR_L / 2 - RUN / 2, STAIR_W, 5, 'n', c);
    else this.stairs(m - STAIR_L / 2 + RUN / 2, y, v, STAIR_W, 5, 'e', c);
    const a = STAIR_W / 2;
    const b = STAIR_L / 2;
    return along ? [v - a, m - b, v + a, m + b] : [m - b, v - a, m + b, v + a];
  }
  /**
   * A lookout with a ladder on one side. Its floor is at y + h + 0.3. Gaps are in its railing, besides the ladder's.
   */
  tower(x: number, z: number, h = 4, rc: string = C.red, side: Side = 's', y = 0, gaps: RailGap[] = []) {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) this.off(0.3, h + 2.4, 0.3, C.dark, x + i * 1.66, y, z + j * 1.66);
    }
    this.box(3.6, 0.3, 3.6, C.wood, x, y + h, z);
    this.railing([x - 1.8, z - 1.8, x + 1.8, z + 1.8], y + h + 0.3, [[side, 0, 1.4], ...gaps], 0.7, C.wood);
    this.off(4.2, 0.4, 4.2, rc, x, y + h + 2.4, z);
    this.off(2.6, 0.4, 2.6, rc, x, y + h + 2.8, z);
    // Hang over the back rail, clear of the ladder and the head of anyone on the deck.
    const [i, j] = OUT[side];
    this.hang(x - i * 1.65, y + h + 2.4, z - j * 1.65, 0.5);
    this.ladder(x + i * 1.8, z + j * 1.8, y, y + h + 0.3, side);
  }
  /** A platform round a tree with a ladder, its floor at y + 4.3. */
  treehouse(x: number, z: number, side: Side = 's', gaps: RailGap[] = [], y = 0) {
    this.off(1.4, 8, 1.4, C.trunk, x, y, z);
    for (const [a, b, c, d] of cut([x - 2.5, z - 2.5, x + 2.5, z + 2.5], [[x - 0.7, z - 0.7, x + 0.7, z + 0.7]]))
      this.span(a, y + 4, b, c, y + 4.3, d, C.wood);
    this.railing([x - 2.5, z - 2.5, x + 2.5, z + 2.5], y + 4.3, [[side, 0, 1.4], ...gaps], 0.8, C.dark);
    this.off(6.4, 2.2, 6.4, C.leaf, x, y + 7.2, z);
    this.off(4.4, 1.8, 4.4, C.leaf2, x, y + 9.4, z);
    this.off(2.2, 1.2, 2.2, C.leaf3, x, y + 11.2, z);
    const [i, j] = OUT[side];
    this.hang(x - i * 1.8, y + 4, z - j * 1.8, 0.7);
    this.bracket(x + i * 0.7, y + 6.2, z + j * 0.7, side);
    this.ladder(x + i * 2.5, z + j * 2.5, y, y + 4.3, side);
  }
  /** Teeth along the top of a wall. */
  merlons(
    ax: Axis,
    x: number,
    z: number,
    l: number,
    y: number,
    c: string = C.stone,
    gap: [number, number][] = [],
    t = 0.4,
    w = 1,
    every = 1.8,
    h = 0.9,
  ) {
    for (let i = -l / 2 + w / 2; i <= l / 2 - w / 2 + 0.01; i += every) {
      if (gap.some(g => i + w / 2 > g[0] - g[1] / 2 && i - w / 2 < g[0] + g[1] / 2)) continue;
      const [px, pz] = offset(ax, x, z, i);
      this.bar(ax, w, h, t, c, px, y, pz, { off: true });
    }
  }
}

function hasRoomForStairs({ inside: [x0, z0, x1, z1] }: Plan, ops: Openings, s: Side) {
  const length = s === 'e' || s === 'w' ? z1 - z0 : x1 - x0;
  return length >= STAIR_L + 1.6 && !ops[s].some(o => o[2] < 0.6);
}
/** The wall for the next stairs, which is `asked` if that is given. Never the side the last flight came up on, whose hole is there. */
function stairSide(plan: Plan, ops: Openings, asked: Side | undefined, was: Side | undefined): Side {
  const sides: Side[] = ['w', 'e', 'n', 's'];
  if (was) sides.unshift(FACING[was]);
  const side = asked ?? sides.find(s => s !== was && hasRoomForStairs(plan, ops, s));
  if (side && hasRoomForStairs(plan, ops, side)) return side;
  const { x, z } = plan;
  throw new Error(
    `No wall for stairs in the house at ${x}, ${z}: it must be at least ${STAIR_L + 2.4} long, with no door`,
  );
}
