// Water that runs downhill, in shallow-water equations: how deep it is in each cell of a grid, and how fast it goes through each side of one. It slows and piles up as it
// shoals, bends round headlands, climbs beaches and drains off them, and a wave steep enough becomes a wall of water by itself.
// The grid is staggered and what crosses a side leaves one cell and enters the next, so none is ever lost (Stelling and Duinmeijer 2003).
// Only + - * / and Math.sqrt, a fixed step, and the same order every time: every machine works out the very same water.

/** Metres across a cell, and seconds in a step. */
export const CELL = 4, STEP = 0.1;
const G = 9.81;
/** The fastest it goes, in metres a second. No side then lets out more than a quarter of what is in a cell, so none can go below empty. */
export const FASTEST = CELL / STEP / 4;
/** Thinner than this, in metres, it stays where it is. */
export const FILM = 0.002;
/** Over a drop it is pulled as hard as over one this deep, in metres. */
const SILL = 1.2;
const FALL = G * STEP / CELL;

/** What comes in and goes out at the edge: how high the sea beyond stands and how fast it goes east and south, at a side by its place in `rim`. Whatever else arrives there goes out for good. */
export type Beyond = { level: Float64Array; east: Float64Array; south: Float64Array };

export class Water {
  readonly nx: number; readonly nz: number;
  /** How high the ground is in each cell, row by row, and how deep the water on it. */
  readonly bed: Float64Array; readonly deep: Float64Array;
  /** Speed east through the west side of each cell, a row being one longer than a row of cells, and south through the north side. */
  east: Float64Array; south: Float64Array;
  private east2: Float64Array; private south2: Float64Array;
  /** How much goes through each side, in square metres a second. */
  private readonly qe: Float64Array; private readonly qs: Float64Array;
  /** How rough the ground is. */
  readonly rough: Float64Array;
  private readonly open: boolean;

  /** `open` lets water in and out at the edge. Otherwise it is walled. */
  constructor(nx: number, nz: number, bed: Float64Array, rough: Float64Array, open: boolean) {
    this.nx = nx; this.nz = nz; this.bed = bed; this.rough = rough; this.open = open;
    this.deep = new Float64Array(nx * nz);
    this.east = new Float64Array((nx + 1) * nz); this.east2 = new Float64Array((nx + 1) * nz); this.qe = new Float64Array((nx + 1) * nz);
    this.south = new Float64Array(nx * (nz + 1)); this.south2 = new Float64Array(nx * (nz + 1)); this.qs = new Float64Array(nx * (nz + 1));
  }
  /** How many sides there are round the edge: the west side north to south, the east side, then the north side west to east, and the south side. */
  get rim() { return 2 * (this.nx + this.nz); }

  step(beyond?: Beyond) {
    this.push();
    if (this.open && beyond) this.edge(beyond);
    [this.east, this.east2] = [this.east2, this.east]; [this.south, this.south2] = [this.south2, this.south];
    this.flow();
  }
  /** New speeds, from how the surface slopes, what the water already does and how rough the ground is. */
  private push() {
    const { nx, nz, bed, deep, rough, east, south, east2, south2, qe, qs } = this, w = nx + 1;
    for (let k = 0; k < nz; k++) for (let i = 1; i < nx; i++) {
      const c = k * nx + i, a = c - 1, f = k * w + i, ha = deep[a], hc = deep[c];
      if (ha <= FILM && hc <= FILM) { east2[f] = 0; continue; }
      const ba = bed[a], bc = bed[c], ea = ba + ha, ec = bc + hc, lip = ba > bc ? ba : bc;
      if (ea <= lip && ec <= lip) { east2[f] = 0; continue; }
      let slope = ec - ea;
      if (slope < 0) { const to = ba - SILL; if (ec < to) slope = (to < ea ? to : ea) - ea; } else { const to = bc - SILL; if (ea < to) slope = ec - (to < ec ? to : ec); }
      const v = east[f], mid = (ha + hc) / 2;
      // What the water brings with it from where it comes.
      const from = (qe[f - 1] + qe[f]) / 2, on = (qe[f] + qe[f + 1]) / 2, n = (qs[a] + qs[c]) / 2, s = (qs[a + nx] + qs[c + nx]) / 2;
      let carried = 0;
      if (from > 0) carried += from * (v - east[f - 1]);
      if (on < 0) carried += on * (east[f + 1] - v);
      if (n > 0 && k > 0) carried += n * (v - east[f - w]);
      if (s < 0 && k < nz - 1) carried += s * (east[f + w] - v);
      const across = (south[a] + south[c] + south[a + nx] + south[c + nx]) / 4, thick = mid > 0.05 ? mid : 0.05;
      const to = (v - STEP * carried / (thick * CELL) - FALL * slope) / (1 + STEP * (rough[a] + rough[c]) / 2 * Math.sqrt(v * v + across * across) / thick);
      east2[f] = to > FASTEST ? FASTEST : to < -FASTEST ? -FASTEST : to;
    }
    for (let k = 1; k < nz; k++) for (let i = 0; i < nx; i++) {
      const c = k * nx + i, a = c - nx, ha = deep[a], hc = deep[c];
      if (ha <= FILM && hc <= FILM) { south2[c] = 0; continue; }
      const ba = bed[a], bc = bed[c], ea = ba + ha, ec = bc + hc, lip = ba > bc ? ba : bc;
      if (ea <= lip && ec <= lip) { south2[c] = 0; continue; }
      let slope = ec - ea;
      if (slope < 0) { const to = ba - SILL; if (ec < to) slope = (to < ea ? to : ea) - ea; } else { const to = bc - SILL; if (ea < to) slope = ec - (to < ec ? to : ec); }
      const v = south[c], mid = (ha + hc) / 2, f = k * w + i;
      const from = (qs[c - nx] + qs[c]) / 2, on = (qs[c] + qs[c + nx]) / 2, l = (qe[f - w] + qe[f]) / 2, r = (qe[f - w + 1] + qe[f + 1]) / 2;
      let carried = 0;
      if (from > 0) carried += from * (v - south[c - nx]);
      if (on < 0) carried += on * (south[c + nx] - v);
      if (l > 0 && i > 0) carried += l * (v - south[c - 1]);
      if (r < 0 && i < nx - 1) carried += r * (south[c + 1] - v);
      const across = (east[f - w] + east[f] + east[f - w + 1] + east[f + 1]) / 4, thick = mid > 0.05 ? mid : 0.05;
      const to = (v - STEP * carried / (thick * CELL) - FALL * slope) / (1 + STEP * (rough[a] + rough[c]) / 2 * Math.sqrt(v * v + across * across) / thick);
      south2[c] = to > FASTEST ? FASTEST : to < -FASTEST ? -FASTEST : to;
    }
  }
  /** At the edge the sea beyond comes in, and whatever doesn't match it goes out (Flather 1976). */
  private edge(o: Beyond) {
    const { nx, nz, bed, deep, east2, south2 } = this, w = nx + 1;
    const out = (c: number, r: number, way: number, sea: number) => {
      const d = deep[c];
      if (d <= FILM) return 0;
      const to = sea + way * (bed[c] + d - o.level[r]) * Math.sqrt(G / d);
      return to > FASTEST ? FASTEST : to < -FASTEST ? -FASTEST : to;
    };
    for (let k = 0; k < nz; k++) { east2[k * w] = out(k * nx, k, -1, o.east[k]); east2[k * w + nx] = out(k * nx + nx - 1, nz + k, 1, o.east[nz + k]); }
    // A strip one cell wide is a channel, open only at its ends.
    if (nz > 1) for (let i = 0; i < nx; i++) { const n = 2 * nz + i, s = n + nx; south2[i] = out(i, n, -1, o.south[n]); south2[nz * nx + i] = out((nz - 1) * nx + i, s, 1, o.south[s]); }
  }
  /** Moves the water at those speeds. */
  private flow() {
    const { nx, nz, bed, deep, east, south, qe, qs } = this, w = nx + 1, share = STEP / CELL;
    for (let k = 0; k < nz; k++) {
      const row = k * nx, side = k * w;
      for (let i = 1; i < nx; i++) {
        const f = side + i, v = east[f];
        if (v === 0) { qe[f] = 0; continue; }
        const c = row + i, a = c - 1, ba = bed[a], bc = bed[c], d = (v > 0 ? ba + deep[a] : bc + deep[c]) - (ba > bc ? ba : bc);
        if (d > 0) qe[f] = v * d; else qe[f] = east[f] = 0;
      }
      qe[side] = east[side] * deep[row]; qe[side + nx] = east[side + nx] * deep[row + nx - 1];
    }
    for (let k = 1; k < nz; k++) for (let c = k * nx; c < k * nx + nx; c++) {
      const v = south[c];
      if (v === 0) { qs[c] = 0; continue; }
      const a = c - nx, ba = bed[a], bc = bed[c], d = (v > 0 ? ba + deep[a] : bc + deep[c]) - (ba > bc ? ba : bc);
      if (d > 0) qs[c] = v * d; else qs[c] = south[c] = 0;
    }
    for (let i = 0; i < nx; i++) { qs[i] = south[i] * deep[i]; qs[nz * nx + i] = south[nz * nx + i] * deep[(nz - 1) * nx + i]; }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const c = k * nx + i, f = k * w + i, d = deep[c] + share * (qe[f] - qe[f + 1] + qs[c] - qs[c + nx]);
      deep[c] = d > 0 ? d : 0;
    }
  }
}
