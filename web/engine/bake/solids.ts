// What is solid at a point or behind a face, trim included.
import type { Rect } from '../kit.ts';
import { cellOf, entryAt, insideGrid, sliceOf, type BakeGrid, type CellBoxes } from './grid.ts';
import { U_AT, V_AT } from './sides.ts';

/** How little of a face may stick out before it counts as showing. */
const SLACK = 1e-6;
/** Slivers of a wall narrower than this are not worth cutting out. */
const SLIVER = 0.01;
/** Just outside a face, where to look for what covers it. */
const JUST_OUT = 0.012;
/** A little more than that. */
const CLEAR = 0.015;

export class Solids {
  /** When each box was last looked at by `walls`, as it can reach into many cells. */
  private readonly seen: Uint32Array;
  private look = 0;
  readonly grid: BakeGrid;
  readonly trim: CellBoxes;

  constructor(grid: BakeGrid, trim: CellBoxes, boxes: number) {
    this.grid = grid;
    this.trim = trim;
    this.seen = new Uint32Array(boxes);
  }

  /** Whether a point is in the ground, a box or a piece of trim. */
  filled(x: number, y: number, z: number): boolean {
    if (insideGrid(this.grid, x, y, z)) return true;
    const cell = cellOf(this.grid, x, z);
    return cell >= 0 && this.trimAt(cell, x, y, z) >= 0;
  }
  private trimAt(cell: number, x: number, y: number, z: number) {
    const { trim } = this;
    if (((trim.yMask[cell] >>> sliceOf(y, this.grid.yBase[cell])) & 1) === 0) return -1;
    if (y >= trim.cellMaxY[cell] || y <= trim.cellMinY[cell]) return -1;
    return entryAt(trim, cell, x, y, z, -1);
  }

  /** Whether nothing reaches into any of the cells a small box is in, near its height. */
  inOpenAir({ x0, y0, z0, x1, y1, z1 }: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }) {
    const { grid: g, trim } = this;
    const i0 = Math.floor(x0 - CLEAR + g.hw);
    const i1 = Math.floor(x1 + CLEAR + g.hw);
    const k0 = Math.floor(z0 - CLEAR + g.hd);
    const k1 = Math.floor(z1 + CLEAR + g.hd);
    if (i1 - i0 > 1 || k1 - k0 > 1 || i0 < 0 || k0 < 0 || i1 >= g.w || k1 >= g.d) return false;
    const low = y0 - CLEAR;
    const high = y1 + CLEAR;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const cell = k * g.w + i;
        if (low < g.h[cell]) return false;
        if (low < g.cellMaxY[cell] && high > g.cellMinY[cell]) return false;
        if (low < trim.cellMaxY[cell] && high > trim.cellMinY[cell]) return false;
      }
    }
    return true;
  }

  /**
   * Whether a piece of side `f`, from `u0` and `v0` to `u1` and `v1`, is wholly covered, by one thing other than the
   * box `not`. Separate bands of trim can cover the corners, edge midpoints and centre while leaving most of a post
   * exposed.
   */
  buried(f: number, out: number, u0: number, v0: number, u1: number, v1: number, not: number): boolean {
    const axis = f >> 1;
    const at = f & 1 ? out - JUST_OUT : out + JUST_OUT;
    const u = (u0 + u1) / 2;
    const v = (v0 + v1) / 2;
    const x = axis === 0 ? at : u;
    const y = axis === 0 ? u : axis === 1 ? at : v;
    const z = axis === 2 ? at : v;
    const { grid: g } = this;
    const cell = cellOf(g, x, z);
    if (cell < 0 ? y < 0 : y < g.h[cell]) return this.underGround(axis, at, u0, v0, u1, v1);
    if (cell < 0) return false;
    if ((g.yMask[cell] >>> sliceOf(y, g.yBase[cell])) & 1 && y < g.cellMaxY[cell] && y > g.cellMinY[cell]) {
      const entry = entryAt(g, cell, x, y, z, not);
      if (entry >= 0) return covers(g.cbox, entry * 6, f, u0, v0, u1, v1);
    }
    const entry = this.trimAt(cell, x, y, z);
    return entry >= 0 && covers(this.trim.cbox, entry * 6, f, u0, v0, u1, v1);
  }

  /** Whether the ground is over the whole of a piece. A step down anywhere along it can expose it. */
  private underGround(axis: number, at: number, u0: number, v0: number, u1: number, v1: number) {
    const { grid: g } = this;
    const top = axis === 0 ? u1 : axis === 1 ? at : v1;
    const i0 = Math.floor((axis === 0 ? at : u0 + SLACK) + g.hw);
    const i1 = Math.floor((axis === 0 ? at : u1 - SLACK) + g.hw);
    const k0 = Math.floor((axis === 2 ? at : v0 + SLACK) + g.hd);
    const k1 = Math.floor((axis === 2 ? at : v1 - SLACK) + g.hd);
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const ground = i < 0 || k < 0 || i >= g.w || k >= g.d ? 0 : g.h[k * g.w + i];
        if (ground < top - SLACK) return false;
      }
    }
    return true;
  }

  /** What boxes other than `not` cover of a piece of an upright side `f`, or null if none do. */
  walls(f: number, out: number, u0: number, v0: number, u1: number, v1: number, not: number): Rect[] | null {
    const { grid: g, seen } = this;
    const { start, cbox, cid, cellMaxY, cellMinY } = g;
    const at = f & 1 ? out - JUST_OUT : out + JUST_OUT;
    const alongX = f < 2;
    const outAt = alongX ? 0 : 2;
    const uAt = U_AT[f];
    const vAt = V_AT[f];
    const low = alongX ? u0 : v0;
    const high = alongX ? u1 : v1;
    const i0 = Math.max(0, Math.floor((alongX ? at : u0) + g.hw));
    const i1 = Math.min(g.w - 1, Math.floor((alongX ? at : u1) + g.hw - 1e-6));
    const k0 = Math.max(0, Math.floor((alongX ? v0 : at) + g.hd));
    const k1 = Math.min(g.d - 1, Math.floor((alongX ? v1 : at) + g.hd - 1e-6));
    const look = ++this.look;
    let covered: Rect[] | null = null;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const cell = k * g.w + i;
        if (low >= cellMaxY[cell] || high <= cellMinY[cell]) continue;
        for (let entry = start[cell], end = start[cell + 1]; entry < end; entry++) {
          const id = cid[entry];
          if (id === not || seen[id] === look) continue;
          seen[id] = look;
          const o = entry * 6;
          if (at <= cbox[o + outAt] || at >= cbox[o + outAt + 3]) continue;
          const a = Math.max(u0, cbox[o + uAt]);
          const b = Math.min(u1, cbox[o + uAt + 3]);
          if (b - a <= SLIVER) continue;
          const p = Math.max(v0, cbox[o + vAt]);
          const q = Math.min(v1, cbox[o + vAt + 3]);
          if (q - p <= SLIVER) continue;
          (covered ??= []).push([a, p, b, q]);
        }
      }
    }
    return covered;
  }
}

/** Whether a box, its bounds at `o`, covers the whole of a piece of side `f`. */
function covers(bounds: Float64Array, o: number, f: number, u0: number, v0: number, u1: number, v1: number) {
  const u = o + U_AT[f];
  const v = o + V_AT[f];
  return (
    u0 >= bounds[u] - SLACK && u1 <= bounds[u + 3] + SLACK && v0 >= bounds[v] - SLACK && v1 <= bounds[v + 3] + SLACK
  );
}
