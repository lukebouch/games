// Snow that comes down a mountain, as a flow of loose stuff averaged over its depth: how deep it is in each cell of a
// grid, and how fast it goes through each side of one.
// Its own top's slope pulls it down. Rubbing on the ground holds it back whatever its speed, so that it can stand in a
// heap, and its own churning does the more the faster it goes
// (Voellmy 1955). It picks up the fresh snow it runs over, spreads out where the ground levels, and stops there.
// Only + - * / and Math.sqrt, a fixed step, and the same order every time: every machine works out the very same
// avalanche.

/** Metres across a cell, and seconds in a step: two ticks. */
export const CELL = 2;
export const STEP = 1 / 30;
/**
 * How hard it is pulled, in metres a second every second. A little more than on Earth, as people fall harder here too.
 */
const G = 16;
/**
 * How steep a heap of it stands, as a rise for each metre along, how steep the ground must be to keep it going once it
 * does, and how fast it may go for how deep it is: the higher, the faster.
 */
export const STANDS = 0.3;
const RUNS = 0.13;
const CHURN = 6000;
/** The fastest it goes, in metres a second, which is less than half a cell in a step. */
export const FASTEST = 27;
/**
 * Thinner than this, in metres, it stays where it is, and anything slower than this, in metres a second, has stopped.
 */
export const FILM = 0.02;
const STILL = 0.02;
/** Steeper than this it falls rather than slides, and is pulled no harder along. */
const SHEER = 1.25;
/** How much of the fresh snow under it it takes up for each metre it goes. */
const TAKES = 0.06;

export class Flow {
  readonly nx: number;
  readonly nz: number;
  /**
   * How high the ground is in each cell, row by row, how deep the snow that moves is on it, and how much more lies
   * there for it to pick up.
   */
  readonly bed: Float64Array;
  readonly deep: Float64Array;
  readonly fresh: Float64Array;
  /**
   * Speed east through the west side of each cell, a row being one longer than a row of cells, and south through the
   * north side.
   */
  readonly east: Float64Array;
  readonly south: Float64Array;
  private readonly east2: Float64Array;
  private readonly south2: Float64Array;
  private readonly qe: Float64Array;
  private readonly qs: Float64Array;
  /** The cells there may be any in: from the first up to the second, in x and then in z. */
  i0: number;
  i1: number;
  k0: number;
  k1: number;
  /** The fastest any of it went in the last step. */
  top = 0;

  constructor(nx: number, nz: number, bed: Float64Array, deep: Float64Array, fresh: Float64Array) {
    this.nx = nx;
    this.nz = nz;
    this.bed = bed;
    this.deep = deep;
    this.fresh = fresh;
    this.east = new Float64Array((nx + 1) * nz);
    this.east2 = new Float64Array((nx + 1) * nz);
    this.qe = new Float64Array((nx + 1) * nz);
    this.south = new Float64Array(nx * (nz + 1));
    this.south2 = new Float64Array(nx * (nz + 1));
    this.qs = new Float64Array(nx * (nz + 1));
    this.i0 = nx;
    this.i1 = 0;
    this.k0 = nz;
    this.k1 = 0;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        if (deep[k * nx + i] > 0) this.reach(i, k);
      }
    }
  }
  /** One cell more on every side of any that has some, and never the outermost, which is where the grid ends. */
  private reach(i: number, k: number) {
    if (i - 1 < this.i0) this.i0 = i > 2 ? i - 1 : 1;
    if (i + 2 > this.i1) this.i1 = i + 2 < this.nx - 1 ? i + 2 : this.nx - 1;
    if (k - 1 < this.k0) this.k0 = k > 2 ? k - 1 : 1;
    if (k + 2 > this.k1) this.k1 = k + 2 < this.nz - 1 ? k + 2 : this.nz - 1;
  }

  step() {
    this.push();
    this.pour();
  }
  /** New speeds through every side. */
  private push() {
    const { nx, bed, deep, east, south, east2, south2, i0, i1, k0, k1 } = this;
    const w = nx + 1;
    const pull = G * STEP;
    let top = 0;
    /**
     * What one side does, between cells `a` and `c`, going at `v` along and `u` across it, with the sides `before` and
     * `after` it going at those.
     */
    const side = (a: number, c: number, v: number, u: number, before: number, after: number) => {
      const ha = deep[a];
      const hc = deep[c];
      if (ha <= FILM && hc <= FILM) return 0;
      const ba = bed[a];
      const bc = bed[c];
      const lip = ba > bc ? ba : bc;
      // Nothing goes over a step it doesn't stand higher than.
      if (ba + ha <= lip && bc + hc <= lip) return 0;
      let s = (ba + ha - bc - hc) / CELL;
      // The front goes on at the speed of what is right behind it.
      if (v === 0) {
        if (before > 0 && hc <= FILM) v = before;
        else if (after < 0 && ha <= FILM) v = after;
      }
      const up = v > 0 ? before : after;
      if (s > SHEER) s = SHEER;
      else if (s < -SHEER) s = -SHEER;
      const flat = 1 / (1 + s * s);
      const h = v > 0 ? ha : v < 0 ? hc : ha > hc ? ha : hc;
      const thick = h > 0.15 ? h : 0.15;
      // What comes from behind brings its speed with it.
      const go = v < 0 ? -v : v;
      const carry = (go * STEP) / CELL;
      let to = v + (up - v) * carry + pull * s * flat;
      const fast = Math.sqrt(to * to + u * u);
      const rub = pull * (RUNS + (STANDS - RUNS) / (1 + fast * fast)) * flat;
      if (fast <= rub) return 0;
      to *= (1 - rub / fast) / (1 + (pull * fast) / (CHURN * thick));
      if (to > FASTEST) to = FASTEST;
      else if (to < -FASTEST) to = -FASTEST;
      if (to < STILL && to > -STILL) return 0;
      const l = to < 0 ? -to : to;
      if (l > top) top = l;
      return to;
    };
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        const v = east[f];
        east2[f] = side(
          c - 1,
          c,
          v,
          (south[c - 1] + south[c] + south[c - 1 + nx] + south[c + nx]) / 4,
          east[f - 1],
          east[f + 1],
        );
      }
    }
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        const v = south[c];
        south2[c] = side(
          c - nx,
          c,
          v,
          (east[f - w] + east[f - w + 1] + east[f] + east[f + 1]) / 4,
          south[c - nx],
          south[c + nx],
        );
      }
    }
    for (let k = k0; k < k1; k++) {
      const o = k * w;
      for (let f = o + i0; f <= o + i1; f++) east[f] = east2[f];
    }
    for (let k = k0; k <= k1; k++) {
      const o = k * nx;
      for (let c = o + i0; c < o + i1; c++) south[c] = south2[c];
    }
    this.top = top;
  }
  /** Moves the snow at those speeds, and picks up what it runs over. */
  private pour() {
    const { nx, bed, deep, fresh, east, south, qe, qs, i0, i1, k0, k1 } = this;
    const share = STEP / CELL;
    const through = (a: number, c: number, v: number) => {
      if (v === 0) return 0;
      const ba = bed[a];
      const bc = bed[c];
      const lip = ba > bc ? ba : bc;
      const over = (v > 0 ? ba + deep[a] : bc + deep[c]) - lip;
      const h = v > 0 ? deep[a] : deep[c];
      const d = over < h ? over : h;
      return d > 0 ? v * d * share : 0;
    };
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        qe[c + k] = through(c - 1, c, east[c + k]);
      }
    }
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        qs[c] = through(c - nx, c, south[c]);
      }
    }
    // No cell gives more than it has.
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        const d = deep[c];
        if (d <= 0) continue;
        const out =
          (qe[f] < 0 ? -qe[f] : 0) +
          (qe[f + 1] > 0 ? qe[f + 1] : 0) +
          (qs[c] < 0 ? -qs[c] : 0) +
          (qs[c + nx] > 0 ? qs[c + nx] : 0);
        if (out <= d) continue;
        const less = d / out;
        if (qe[f] < 0) qe[f] *= less;
        if (qe[f + 1] > 0) qe[f + 1] *= less;
        if (qs[c] < 0) qs[c] *= less;
        if (qs[c + nx] > 0) qs[c + nx] *= less;
      }
    }
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        let d = deep[c] + qe[f] - qe[f + 1] + qs[c] - qs[c + nx];
        if (d < 1e-9) d = 0;
        if (d > 0.1 && fresh[c] > 0) {
          const u = (east[f] + east[f + 1]) / 2;
          const v = (south[c] + south[c + nx]) / 2;
          const more = TAKES * Math.sqrt(u * u + v * v) * STEP;
          const got = more < fresh[c] ? more : fresh[c];
          d += got;
          fresh[c] -= got;
        }
        deep[c] = d;
        if (d > FILM && (i - 1 <= i0 || i + 2 >= i1 || k - 1 <= k0 || k + 2 >= k1)) this.reach(i, k);
      }
    }
  }
}
