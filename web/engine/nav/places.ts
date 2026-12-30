// The first half of making a nav (build.ts): every place on the grid with room for a body to stand or crouch.
import { AFLOAT, airy, type Lift, type World } from '../world.ts';
import { HALF, LOW, TALL } from '../numbers.ts';
import { grown, NARROW, type Ids } from './arrays.ts';
import { E } from './graph.ts';

const EPS = 1e-6;
const clampIndex = (v: number, last: number) => (v < 0 ? 0 : v > last ? last : v);

const within = (l: Lift, x: number, z: number) => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1;
function inShaft(lifts: readonly Lift[], x: number, z: number) {
  for (const l of lifts) {
    if (within(l, x, z)) return true;
  }
  return false;
}

/** The grid a map's nav is on. Its columns are `cell` apart, and the first is at `ox`, `oz`. */
export type Grid = { cell: number; nx: number; nz: number; ox: number; oz: number };

/** How high deep water stands over each metre of the field, or nothing where no water is deep. */
export function drownedCells(w: World): Float32Array | null {
  if (!w.water.some(q => q.deep)) return null;
  const top = new Float32Array(w.w * w.d).fill(-Infinity);
  for (const q of w.water) {
    if (!q.deep) continue;
    for (let z = Math.max(0, q.z0 + w.d / 2); z < Math.min(w.d, q.z1 + w.d / 2); z++) {
      for (let x = Math.max(0, q.x0 + w.w / 2); x < Math.min(w.w, q.x1 + w.w / 2); x++) {
        const c = Math.floor(z) * w.w + Math.floor(x);
        if (w.terrain.h[c] < q.y) top[c] = q.y;
      }
    }
  }
  return top;
}

/** Standing places, found a row of the grid at a time. */
export class Places {
  count = 0;
  /** Which column of the grid each is in, along each axis. */
  xi: Uint16Array;
  zi: Uint16Array;
  /** How high each is, and as a number in `heights`: there are few, as most of a field is level or in steps. */
  y: Float64Array;
  yi: Ids;
  heights = new Float64Array(256);
  heightCount = 0;
  low: Uint8Array;
  off: Uint8Array;
  readonly column: Int32Array;

  private readonly w: World;
  private readonly grid: Grid;
  /** Nobody walks on the bed of deep water, so there is nowhere to stand there: robots keep to the shallows. */
  private readonly drowned: Float32Array | null;
  private readonly sceneryBox: Uint8Array;
  /** What the column being looked at has in it: tops to stand on, and boxes to bump into. */
  private readonly tops: number[] = [];
  private readonly topOff: number[] = [];
  private topCount = 0;
  private readonly boxFrom: number[] = [];
  private readonly boxTo: number[] = [];
  private boxCount = 0;
  private readonly heightNumbers = new Map<number, number>();
  /** The column being looked at, and the number of the height last found. */
  private atI = 0;
  private atK = 0;
  private atHeight = 0;

  constructor(w: World, grid: Grid, sceneryBox: Uint8Array, drowned: Float32Array | null) {
    this.w = w;
    this.grid = grid;
    this.sceneryBox = sceneryBox;
    this.drowned = drowned;
    if (Math.max(grid.nx, grid.nz) > NARROW) throw new Error('The map is too big for robots');
    const columns = grid.nx * grid.nz;
    const capacity = Math.max(16, Math.ceil(columns * 1.25));
    this.xi = new Uint16Array(capacity);
    this.zi = new Uint16Array(capacity);
    this.y = new Float64Array(capacity);
    this.yi = new Uint16Array(capacity);
    this.low = new Uint8Array(capacity);
    this.off = new Uint8Array(capacity);
    this.column = new Int32Array(columns + 1);
  }

  x(node: number): number {
    return this.grid.ox + this.xi[node] * this.grid.cell;
  }
  z(node: number): number {
    return this.grid.oz + this.zi[node] * this.grid.cell;
  }
  columnOf(node: number): number {
    return this.zi[node] * this.grid.nx + this.xi[node];
  }

  findRow(k: number) {
    const { nx, ox, oz, cell } = this.grid;
    const z = oz + k * cell;
    this.atK = k;
    for (let i = 0; i < nx; i++) {
      this.atI = i;
      this.findColumn(ox + i * cell, z);
      this.column[k * nx + i + 1] = this.count;
    }
  }

  private findColumn(x: number, z: number) {
    const { w: W, d: D, terrain, grid, lifts } = this.w;
    const { start } = grid;
    const hw = W / 2;
    const hd = D / 2;
    // The ground a body here reaches over, and that it reaches over enough of to stand on.
    const i0 = clampIndex(Math.floor(x - HALF + EPS + hw), W - 1);
    const i1 = clampIndex(Math.floor(x + HALF - EPS + hw), W - 1);
    const k0 = clampIndex(Math.floor(z - HALF + EPS + hd), D - 1);
    const k1 = clampIndex(Math.floor(z + HALF - EPS + hd), D - 1);
    const standI0 = Math.max(0, Math.floor(x - HALF + hw + E));
    const standI1 = Math.min(W - 1, Math.floor(x + HALF + hw - E));
    const standK0 = Math.max(0, Math.floor(z - HALF + hd + E));
    const standK1 = Math.min(D - 1, Math.floor(z + HALF + hd - E));

    let hasBox = false;
    let highest = -Infinity;
    let lowest = Infinity;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * W + i;
        const h = terrain.h[c];
        if (h > highest) highest = h;
        if (h < lowest) lowest = h;
        if (start[c] < start[c + 1]) hasBox = true;
      }
    }

    // In the open the highest ground under a body is the one place to stand, and nothing is over it.
    const whole = standI0 === i0 && standI1 === i1 && standK0 === k0 && standK1 === k1;
    const lifted = !!lifts && inShaft(lifts, x, z);
    if (!hasBox && !lifted && whole && (lowest === highest || highest - lowest > EPS)) {
      if (!this.isDrowned(x, highest, z)) this.add(highest, 0, 0);
      return;
    }

    this.topCount = 0;
    this.boxCount = 0;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * W + i;
        const standable = i >= standI0 && i <= standI1 && k >= standK0 && k <= standK1;
        if (standable) this.addTop(terrain.h[c], 0);
        if (start[c] < start[c + 1]) this.gatherBoxes(c, x, z, standable);
      }
    }
    // In an elevator, every stop is somewhere to stand.
    if (lifted) this.addStops(lifts, x, z);
    this.sortTops();
    for (let t = 0; t < this.topCount; t++) this.tryTop(x, z, t, highest);
  }

  private addStops(lifts: readonly Lift[], x: number, z: number) {
    for (const l of lifts) {
      if (within(l, x, z)) for (const stop of l.stops) this.addTop(stop, 0);
    }
  }
  private gatherBoxes(c: number, x: number, z: number, standable: boolean) {
    const { start, ids, b } = this.w.grid;
    for (let j = start[c]; j < start[c + 1]; j++) {
      const id = ids[j];
      const o = id * 6;
      const x0 = b[o];
      const x1 = b[o + 3];
      const z0 = b[o + 2];
      const z1 = b[o + 5];
      if (x - HALF + EPS < x1 && x + HALF - EPS > x0 && z - HALF + EPS < z1 && z + HALF - EPS > z0) {
        this.boxFrom[this.boxCount] = b[o + 1];
        this.boxTo[this.boxCount] = b[o + 4];
        this.boxCount++;
      }
      if (standable && x - HALF + E < x1 && x + HALF - E > x0 && z - HALF + E < z1 && z + HALF - E > z0)
        this.addTop(b[o + 4], this.sceneryBox[id]);
    }
  }

  /** Two things as high as each other are one place to stand, and scenery only if both are. */
  private addTop(y: number, off: number) {
    for (let t = 0; t < this.topCount; t++) {
      if (this.tops[t] === y) {
        if (!off) this.topOff[t] = 0;
        return;
      }
    }
    this.tops[this.topCount] = y;
    this.topOff[this.topCount] = off;
    this.topCount++;
  }

  private sortTops() {
    const { tops, topOff } = this;
    for (let t = 1; t < this.topCount; t++) {
      const y = tops[t];
      const off = topOff[t];
      let at = t;
      for (; at > 0 && tops[at - 1] > y; at--) {
        tops[at] = tops[at - 1];
        topOff[at] = topOff[at - 1];
      }
      tops[at] = y;
      topOff[at] = off;
    }
  }

  /** Makes a node of one of the tops if there is room over it, at least to crouch. */
  private tryTop(x: number, z: number, t: number, ground: number) {
    const y = this.tops[t];
    const feet = y + EPS;
    if (feet < ground) return;
    let low = 0;
    for (let m = 0; m < this.boxCount; m++) {
      if (feet >= this.boxTo[m]) continue;
      if (y + LOW - EPS > this.boxFrom[m]) return;
      if (y + TALL - EPS > this.boxFrom[m]) low = 1;
    }
    if (!this.isDrowned(x, y, z)) this.add(y, low, this.topOff[t]);
  }

  private isDrowned(x: number, y: number, z: number) {
    if (!this.drowned) return false;
    const { w } = this;
    const i = Math.floor(x + w.w / 2);
    const k = Math.floor(z + w.d / 2);
    const inside = i >= 0 && k >= 0 && i < w.w && k < w.d;
    return inside && this.drowned[k * w.w + i] - y > AFLOAT && !airy(w, x, y + 0.01, z);
  }

  private add(y: number, low: number, off: number) {
    if (this.count === this.y.length) this.grow();
    const node = this.count++;
    if (!node || y !== this.heights[this.atHeight]) this.atHeight = this.heightNumber(y);
    this.xi[node] = this.atI;
    this.zi[node] = this.atK;
    this.y[node] = y;
    this.yi[node] = this.atHeight;
    this.low[node] = low;
    this.off[node] = off;
  }
  private heightNumber(y: number) {
    const had = this.heightNumbers.get(y);
    if (had !== undefined) return had;
    const at = this.heightCount++;
    if (at === this.heights.length) this.heights = grown(this.heights, at * 2);
    if (at === NARROW) this.yi = new Int32Array(this.yi);
    this.heights[at] = y;
    this.heightNumbers.set(y, at);
    return at;
  }
  private grow() {
    const capacity = Math.ceil(this.y.length * 1.5);
    this.xi = grown(this.xi, capacity);
    this.zi = grown(this.zi, capacity);
    this.y = grown(this.y, capacity);
    this.yi = grown(this.yi, capacity);
    this.low = grown(this.low, capacity);
    this.off = grown(this.off, capacity);
  }
}
