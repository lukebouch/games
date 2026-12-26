// Where each side's robots have lately seen, heard or been shot by the other side: what a side has learnt of the ways
// the other side comes, as a person learns a map.
// Robots go round the busy parts on a raid and put sentries where they watch the busiest.

/** Metres a cell. */
const CELL = 4;
/** What is left of what was noticed after each half second, so it is mostly forgotten in a minute or so. */
const FADE = 0.99;

export class Traffic {
  private readonly cols: number;
  private readonly rows: number;
  private readonly w: number;
  private readonly d: number;
  /** For each side that noticed, by team, and one for those without teams. */
  private readonly grids: Float32Array[];
  constructor(w: number, d: number) {
    this.w = w;
    this.d = d;
    this.cols = Math.ceil(w / CELL);
    this.rows = Math.ceil(d / CELL);
    this.grids = [0, 1, 2].map(() => new Float32Array(this.cols * this.rows));
  }
  private grid(side: number) {
    return this.grids[side === 0 || side === 1 ? side : 2];
  }
  private cell(x: number, z: number) {
    const i = Math.floor((x + this.w / 2) / CELL);
    const j = Math.floor((z + this.d / 2) / CELL);
    return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? -1 : j * this.cols + i;
  }
  /** Someone of the other side noticed by `side` at x, z. */
  add(side: number, x: number, z: number, n = 1) {
    const c = this.cell(x, z);
    if (c >= 0) this.grid(side)[c] += n;
  }
  /** How much `side` has noticed of the other side about x, z. */
  at(side: number, x: number, z: number) {
    const c = this.cell(x, z);
    return c < 0 ? 0 : this.grid(side)[c];
  }
  /** All `side` has noticed within `r` metres of x, z. */
  near(side: number, x: number, z: number, r: number) {
    const g = this.grid(side);
    let n = 0;
    for (let dz = -r; dz <= r; dz += CELL) {
      for (let dx = -r; dx <= r; dx += CELL) {
        if (dx * dx + dz * dz > r * r) continue;
        const c = this.cell(x + dx, z + dz);
        if (c >= 0) n += g[c];
      }
    }
    return n;
  }
  /** Every half second. */
  fade() {
    for (const g of this.grids) {
      for (let i = 0; i < g.length; i++) g[i] *= FADE;
    }
  }
}
