// Draws a random map: starts sealed in by bricks, steel that cuts nobody off, and clearings to dig into.
import { BOX, FIXED, FLOOR, SIZES, defaults, type Settings } from './rules.ts';
import { Grid } from './grid.ts';

const CLEARING = 100; // the pocket number all clearings share, above any player's

type Made = { grid: Grid; map: number[]; spawns: number[] };

export function generate(count: number, set: Settings = defaults(), rnd: () => number = Math.random): Made {
  let [W, H] = SIZES[set.size];
  for (let tries = 1; ; tries++) {
    // Crowded settings can be impossible to fit, so make room rather than retry forever.
    if (tries % 100 === 0) {
      W += 2;
      H += 2;
    }
    const digging = new Digging(new Grid(W, H), rnd);
    const spawns = digging.starts(count, set.blast);
    if (!spawns) continue;
    digging.steel(W * H * set.steel, spawns[0]);
    // Steel never splits the map, so with the bricks gone everyone can still reach everyone.
    if (set.boxes) digging.clearings(W * H * set.boxes);
    else digging.sweepBricks();
    return { grid: digging.grid, map: digging.map, spawns };
  }
}

/** A map while it is being made: all bricks to begin with. */
class Digging {
  readonly grid: Grid;
  map: number[];
  /** The pocket each dug out square is part of, or 0. */
  private pocket: number[];
  private rnd: () => number;

  constructor(grid: Grid, rnd: () => number) {
    const size = grid.W * grid.H;
    this.grid = grid;
    this.rnd = rnd;
    this.map = Array(size).fill(BOX);
    this.pocket = Array(size).fill(0);
  }

  /** Digs everyone a pocket to start in. Nothing if they didn't fit. */
  starts(count: number, blast: number): number[] | null {
    const spawns: number[] = [];
    for (let id = 1; id <= count; id++) {
      const c = this.farSpot(spawns, id);
      if (c < 0) return null;
      this.carve(c, blast + 4 + this.below(3), id);
      spawns.push(c);
    }
    // Every start needs somewhere safe to run from a bomb dropped where you stand.
    const open = (c: number) => this.map[c] === FLOOR;
    const escapable = spawns.every(s => Math.max(...this.grid.flood(s, open).values()) > blast);
    return escapable ? spawns : null;
  }

  /** Steel blocks go in one at a time and never cut off part of the map. */
  steel(share: number, start: number) {
    const { grid, map } = this;
    const wanted = Math.round(share);
    const passable = (c: number) => map[c] !== FIXED;
    let placed = 0;
    for (let k = 0; k < map.length && placed < wanted; k++) {
      const c = this.anywhere();
      if (map[c] !== BOX) continue;
      map[c] = FIXED;
      const open = map.filter(v => v !== FIXED).length;
      if (grid.flood(start, passable).size < open) map[c] = BOX;
      else placed++;
    }
  }

  /** Clearings may join each other but never open a starting pocket. They stop at `bricks` left. */
  clearings(bricks: number) {
    for (let k = 0; k < 2000; k++) {
      const left = this.map.filter(v => v === BOX).length - bricks;
      if (left <= 0) break;
      const c = this.anywhere();
      if (this.free(c, CLEARING)) this.carve(c, Math.min(Math.ceil(left), 2 + this.below(5)), CLEARING);
    }
  }

  sweepBricks() {
    this.map = this.map.map(v => (v === BOX ? FLOOR : v));
  }

  private below(n: number) {
    return Math.floor(this.rnd() * n);
  }

  private anywhere() {
    return Math.floor(this.rnd() * this.grid.W * this.grid.H);
  }

  /** A cell can be carved only if it touches no other pocket, so pockets always start sealed. */
  private free(c: number, id: number) {
    const { map, pocket } = this;
    return map[c] === BOX && this.grid.neighbors(c).every(n => !pocket[n] || pocket[n] === id);
  }

  /** The best of several random spots, or -1: that keeps starts spread out without being predictable. */
  private farSpot(spawns: number[], id: number) {
    const { grid } = this;
    let best = -1;
    let bestD = -1;
    for (let k = 0; k < 40; k++) {
      const c = this.anywhere();
      if (!this.free(c, id)) continue;
      const p = grid.center(c);
      const gaps = spawns.map(s => {
        const q = grid.center(s);
        return Math.hypot(p.x - q.x, p.y - q.y);
      });
      const d = Math.min(99, ...gaps);
      if (d > bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  /** Digs a wandering pocket of `size` squares, or as many as there is room for. */
  private carve(start: number, size: number, id: number) {
    const freeAround = (c: number) => this.grid.neighbors(c).filter(n => this.free(n, id));
    const cells: number[] = [];
    let c = start;
    while (cells.length < size) {
      this.map[c] = FLOOR;
      this.pocket[c] = id;
      cells.push(c);
      const ahead = freeAround(c);
      const next = ahead.length ? ahead : cells.flatMap(freeAround);
      if (!next.length) break;
      c = next[this.below(next.length)];
    }
  }
}
