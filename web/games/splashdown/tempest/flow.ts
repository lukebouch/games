// Snow that comes down a mountain, as a flow of loose stuff averaged over its depth: how deep it is in each cell of a
// grid, and how fast it goes through each side of one.
// Its own top's slope pulls it down. Rubbing on the ground holds it back whatever its speed, so that it can stand in a
// heap, and its own churning does the more the faster it goes (Voellmy 1955). It picks up the fresh snow it runs over,
// spreads out where the ground levels, and stops there.
// Only + - * / and Math.sqrt, a fixed step, and the same order every time: every machine works out the very same
// avalanche.

/** Metres across a cell, and seconds in a step: two ticks. */
export const CELL = 2;
export const STEP = 1 / 30;
/**
 * How hard it is pulled, in metres a second every second. A little more than on Earth, as people fall harder here too.
 */
const PULL = 16;
/**
 * How steep a heap of it stands, as a rise for each metre along, how steep the ground must be to keep it going once it
 * does, and how fast it may go for how deep it is: the higher, the faster.
 */
const STANDS = 0.3;
const RUNS = 0.13;
const CHURN = 6000;
/** The fastest it goes, in metres a second, which is less than half a cell in a step. */
const FASTEST = 27;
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
  /** The next of those, while they are worked out. */
  private readonly east2: Float64Array;
  private readonly south2: Float64Array;
  /** How much of the depth of a cell goes through each of those sides in a step. */
  private readonly throughWest: Float64Array;
  private readonly throughNorth: Float64Array;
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
    this.throughWest = new Float64Array((nx + 1) * nz);
    this.south = new Float64Array(nx * (nz + 1));
    this.south2 = new Float64Array(nx * (nz + 1));
    this.throughNorth = new Float64Array(nx * (nz + 1));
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
    const { nx, east, south, east2, south2, i0, i1, k0, k1 } = this;
    const w = nx + 1;
    this.top = 0;
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        const across = (south[c - 1] + south[c] + south[c - 1 + nx] + south[c + nx]) / 4;
        east2[f] = this.speed(c - 1, c, east[f], across, east[f - 1], east[f + 1]);
      }
    }
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        const f = c + k;
        const across = (east[f - w] + east[f - w + 1] + east[f] + east[f + 1]) / 4;
        south2[c] = this.speed(c - nx, c, south[c], across, south[c - nx], south[c + nx]);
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
  }
  /**
   * How fast it goes next through the side between cells `a` and `c`, where it goes at `v` along and `across` it, with
   * the sides `before` and `after` it going at those.
   */
  private speed(a: number, c: number, v: number, across: number, before: number, after: number) {
    const deepA = this.deep[a];
    const deepC = this.deep[c];
    if (deepA <= FILM && deepC <= FILM) return 0;
    const topA = this.bed[a] + deepA;
    const topC = this.bed[c] + deepC;
    // Nothing goes over a step it doesn't stand higher than.
    const lip = this.bed[a] > this.bed[c] ? this.bed[a] : this.bed[c];
    if (topA <= lip && topC <= lip) return 0;
    // The front goes on at the speed of what is right behind it.
    if (v === 0) {
      if (before > 0 && deepC <= FILM) v = before;
      else if (after < 0 && deepA <= FILM) v = after;
    }
    const slope = limited((this.bed[a] + deepA - this.bed[c] - deepC) / CELL, SHEER);
    const flat = 1 / (1 + slope * slope);
    const pull = PULL * STEP;
    // What comes from behind brings its speed with it.
    const carry = ((v < 0 ? -v : v) * STEP) / CELL;
    const next = v + ((v > 0 ? before : after) - v) * carry + pull * slope * flat;
    const fast = Math.sqrt(next * next + across * across);
    const rub = pull * (RUNS + (STANDS - RUNS) / (1 + fast * fast)) * flat;
    if (fast <= rub) return 0;
    const h = behind(v, deepA, deepC);
    const thick = h > 0.15 ? h : 0.15;
    const slowed = limited(next * ((1 - rub / fast) / (1 + (pull * fast) / (CHURN * thick))), FASTEST);
    const pace = slowed < 0 ? -slowed : slowed;
    if (pace < STILL) return 0;
    if (pace > this.top) this.top = pace;
    return slowed;
  }

  /** Moves the snow at those speeds, and picks up what it runs over. */
  private pour() {
    const { nx, east, south, throughWest, throughNorth, i0, i1, k0, k1 } = this;
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        throughWest[c + k] = this.through(c - 1, c, east[c + k]);
      }
    }
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * nx + i;
        throughNorth[c] = this.through(c - nx, c, south[c]);
      }
    }
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) this.ration(k * nx + i, k);
    }
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        const d = this.settle(k * nx + i, k);
        if (d > FILM && (i - 1 <= i0 || i + 2 >= i1 || k - 1 <= k0 || k + 2 >= k1)) this.reach(i, k);
      }
    }
  }
  /** How much goes through the side between cells `a` and `c` at a speed. */
  private through(a: number, c: number, v: number) {
    if (v === 0) return 0;
    const { bed, deep } = this;
    const lip = bed[a] > bed[c] ? bed[a] : bed[c];
    const from = v > 0 ? a : c;
    const over = bed[from] + deep[from] - lip;
    const d = over < deep[from] ? over : deep[from];
    return d > 0 ? v * d * (STEP / CELL) : 0;
  }
  /** No cell gives more than it has: `c`, which is in row `k`. */
  private ration(c: number, k: number) {
    const { nx, deep, throughWest: we, throughNorth: ns } = this;
    const d = deep[c];
    if (d <= 0) return;
    const f = c + k;
    const s = c + nx;
    const west = we[f] < 0 ? -we[f] : 0;
    const east = we[f + 1] > 0 ? we[f + 1] : 0;
    const north = ns[c] < 0 ? -ns[c] : 0;
    const south = ns[s] > 0 ? ns[s] : 0;
    const out = west + east + north + south;
    if (out <= d) return;
    const less = d / out;
    if (west) we[f] *= less;
    if (east) we[f + 1] *= less;
    if (north) ns[c] *= less;
    if (south) ns[s] *= less;
  }
  /** How deep it is in cell `c`, in row `k`, once what goes through its sides has gone. */
  private settle(c: number, k: number) {
    const { nx, deep, fresh, east, south, throughWest, throughNorth } = this;
    const f = c + k;
    let d = deep[c] + throughWest[f] - throughWest[f + 1] + throughNorth[c] - throughNorth[c + nx];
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
    return d;
  }
}

const limited = (v: number, most: number) => (v > most ? most : v < -most ? -most : v);
/** How deep it is behind the way it goes, or on the deeper side if it doesn't yet. */
function behind(v: number, deepA: number, deepC: number) {
  if (v > 0) return deepA;
  if (v < 0) return deepC;
  return deepA > deepC ? deepA : deepC;
}
