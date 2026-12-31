import { H, TOP, W, type Box, type Spot } from './level.ts';

/** How many steps ahead a walker looks for a corner to cut. */
const LOOK_AHEAD = 24;
/** How many cells from a spot nobody fits in to look for one where they do. */
const NEARBY = 6;

/** A grid of where someone fits, for finding the way round walls. */
export class Nav {
  private cols: number;
  private rows: number;
  private free: Uint8Array;
  /** Steps from each cell to where the last walker was going, or -1. */
  private dist: Int32Array;
  private queue: Int32Array;
  private measuredGoal = -1;
  private cell: number;

  constructor(walls: readonly Box[], r = 0.45, cell = 0.5) {
    this.cell = cell;
    this.cols = Math.ceil(W / cell);
    this.rows = Math.ceil((H - TOP) / cell);
    const n = this.cols * this.rows;
    this.free = new Uint8Array(n);
    this.dist = new Int32Array(n);
    this.queue = new Int32Array(n);
    for (let c = 0; c < n; c++) this.free[c] = +fits(this.middle(c), r, walls);
  }
  /** Where to head next on the way from one spot to another. */
  toward(from: Spot, to: Spot): Spot {
    if (this.clear(from, to)) return to;
    const goal = this.near(to);
    const start = this.near(from);
    if (goal < 0 || start < 0 || !this.measure(goal, start)) return to;
    const path = this.downhill(start);
    let far = path.length ? this.middle(path[0]) : to;
    for (const c of path) {
      const spot = this.middle(c);
      if (!this.clear(from, spot)) break;
      far = spot;
    }
    return far;
  }

  /** The whole walk for a map. Unlike a guard, the map must never guess across a wall. */
  route(from: Spot, to: Spot): Spot[] | null {
    const start = this.near(from);
    const goal = this.near(to);
    if (goal < 0 || start < 0) return null;
    // While someone follows a route, all the steps nearer the goal are already marked.
    if (goal !== this.measuredGoal || this.dist[start] < 0) {
      if (!this.measure(goal, start)) return null;
    }
    return [this.middle(start), ...this.downhill(start, Infinity).map(c => this.middle(c))];
  }

  private middle(c: number): Spot {
    return {
      x: ((c % this.cols) + 0.5) * this.cell,
      y: TOP + (Math.floor(c / this.cols) + 0.5) * this.cell,
    };
  }
  private at(p: Spot) {
    const i = Math.min(this.cols - 1, Math.max(0, Math.floor(p.x / this.cell)));
    const j = Math.min(this.rows - 1, Math.max(0, Math.floor((p.y - TOP) / this.cell)));
    return j * this.cols + i;
  }
  /** The cell a spot is in, or one close by if nobody fits there, or -1. */
  private near(p: Spot) {
    const c = this.at(p);
    if (this.free[c]) return c;
    const { cols, rows, free } = this;
    for (let ring = 1; ring < NEARBY; ring++) {
      for (let dj = -ring; dj <= ring; dj++) {
        for (let di = -ring; di <= ring; di++) {
          const i = (c % cols) + di;
          const j = Math.floor(c / cols) + dj;
          if (i >= 0 && j >= 0 && i < cols && j < rows && free[j * cols + i]) return j * cols + i;
        }
      }
    }
    return -1;
  }
  /** Whether someone can walk straight from one spot to another. */
  private clear(a: Spot, b: Spot) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (this.cell * 0.5));
    for (let s = 1; s < n; s++) {
      if (!this.free[this.at({ x: a.x + ((b.x - a.x) * s) / n, y: a.y + ((b.y - a.y) * s) / n })]) return false;
    }
    return true;
  }
  /** Whether `n`, a step from `c`, is on the grid and not round the other side of it. */
  private beside(c: number, n: number) {
    const { cols, free } = this;
    if (n < 0 || n >= free.length) return false;
    if (n === c - 1) return c % cols !== 0;
    if (n === c + 1) return c % cols !== cols - 1;
    return true;
  }
  /** Counts the steps to `goal`, spreading out from it until they reach `start`. Says whether they did. */
  private measure(goal: number, start: number) {
    const { cols, dist, queue, free } = this;
    this.measuredGoal = goal;
    dist.fill(-1);
    dist[goal] = 0;
    let head = 0;
    let tail = 0;
    queue[tail++] = goal;
    while (head < tail && dist[start] < 0) {
      const c = queue[head++];
      for (const n of [c - 1, c + 1, c - cols, c + cols]) {
        if (!this.beside(c, n) || !free[n] || dist[n] >= 0) continue;
        dist[n] = dist[c] + 1;
        queue[tail++] = n;
      }
    }
    return dist[start] >= 0;
  }
  /** The next cells on the way from `start`, each a step nearer. */
  private downhill(start: number, limit = LOOK_AHEAD) {
    const { cols, dist } = this;
    const path: number[] = [];
    let c = start;
    while (dist[c] > 0 && path.length < limit) {
      let best = c;
      for (const n of [c - 1, c + 1, c - cols, c + cols]) {
        if (this.beside(c, n) && dist[n] >= 0 && dist[n] < dist[best]) best = n;
      }
      if (best === c) break;
      path.push((c = best));
    }
    return path;
  }
}

/** Whether someone of radius `r` can stand here. */
function fits({ x, y }: Spot, r: number, walls: readonly Box[]) {
  return (
    x > r &&
    y > TOP + r &&
    x < W - r &&
    y < H - r &&
    !walls.some(q => x > q.x0 - r && x < q.x1 + r && y > q.y0 - r && y < q.y1 + r)
  );
}
