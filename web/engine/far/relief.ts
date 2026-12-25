// The lie of far land, measured cell by cell before any of it is drawn: how high it is, what the sun gets to and what
// colour it is.

/**
 * Land cut into blocks `s` across, whose edges lie on whole multiples of it, on a rectangle `w` by `d` about the
 * middle.
 */
export type Lie = {
  w: number;
  d: number;
  s: number;
  /** What heights are rounded to. */
  step?: number;
  /** How high it stands above the sea. 0 or less is open sea. */
  high(x: number, z: number): number;
  /** Where it ends below, for what hangs in the air or has a hole through it. */
  low?(x: number, z: number): number;
  /** The colour on top. `drop` is how far down the lowest of its neighbours is. */
  top(x: number, z: number, y: number, drop: number): string;
  /** The colour of a cliff at `y`, and how high each band of colour is, if it has any. */
  side(x: number, z: number, y: number, drop: number): string;
  band?: number;
  /** What its top is made of, if not of what the rest is. */
  kind?(x: number, z: number, y: number): number;
  /** Without the white water round its foot. */
  dry?: boolean;
};

/** How much sun gets to what lies in the shadow of something. */
const SHADOW = 0.18;
/** How far apart, in cells, the heights are that a slope is told from. */
const AWAY = 2;

export class Relief {
  readonly lie: Lie;
  readonly s: number;
  readonly nx: number;
  readonly nz: number;
  /** How many cells to a row, with one of open sea at each end, as there is a row of it before and after. */
  readonly row: number;
  /** By `cell`: the height of each, where it ends below, whether the sun gets to it, and how far it leans towards it. */
  readonly top: Float32Array;
  readonly low: Float32Array;
  readonly shade: Float32Array;
  readonly lean: Float32Array;
  /** By `k * nx + i`: the colour of each and what it is made of. */
  readonly colour: string[] = [];
  readonly kind: Uint8Array;

  /** `sun` is the way to the sun as the land itself lies, and `kind` what it is made of if it doesn't say. */
  constructor(lie: Lie, sun: readonly [number, number, number], kind: number) {
    this.lie = lie;
    this.s = lie.s;
    this.nx = 2 * Math.ceil(lie.w / lie.s / 2);
    this.nz = 2 * Math.ceil(lie.d / lie.s / 2);
    this.row = this.nx + 2;
    const n = this.row * (this.nz + 2);
    this.top = new Float32Array(n);
    this.low = new Float32Array(n);
    this.shade = new Float32Array(n).fill(1);
    this.lean = new Float32Array(n).fill(1);
    this.kind = new Uint8Array(this.nx * this.nz);
    const most = this.measure();
    this.castShadows(sun, most);
    this.slope(sun);
    this.paint(kind);
  }

  x(i: number) {
    return (i - this.nx / 2) * this.s;
  }
  z(k: number) {
    return (k - this.nz / 2) * this.s;
  }
  cell(i: number, k: number) {
    return (k + 1) * this.row + i + 1;
  }
  /** How high it came out at a place. */
  readonly height = (x: number, z: number) => {
    const i = Math.floor(x / this.s + this.nx / 2);
    const k = Math.floor(z / this.s + this.nz / 2);
    return i < 0 || k < 0 || i >= this.nx || k >= this.nz ? 0 : this.top[this.cell(i, k)];
  };

  private get step() {
    return this.lie.step ?? this.s / 2;
  }
  private round(y: number) {
    return Math.max(0, Math.round(y / this.step) * this.step);
  }
  /** Sets the heights, and says what the greatest is. */
  private measure() {
    const { lie } = this;
    let most = 0;
    for (let k = 0; k < this.nz; k++) {
      for (let i = 0; i < this.nx; i++) {
        const x = this.x(i + 0.5);
        const z = this.z(k + 0.5);
        const c = this.cell(i, k);
        const top = this.round(lie.high(x, z));
        const low = top > 0 && lie.low ? this.round(lie.low(x, z)) : 0;
        this.top[c] = top > low ? top : 0;
        this.low[c] = top > low ? low : 0;
        most = Math.max(most, top);
      }
    }
    return most;
  }
  private castShadows([sx, sy, sz]: readonly [number, number, number], most: number) {
    const { s, step } = this;
    const flat = Math.hypot(sx, sz) || 1;
    /** Whether anything on the way to the sun stands over it. */
    const shadowed = (x: number, z: number, y: number) => {
      for (let t = 1.4; t < 40; t += t < 8 ? 1 : 2.5) {
        const up = y + (t * s * sy) / flat;
        if (up > most) return false;
        if (this.height(x + (sx / flat) * t * s, z + (sz / flat) * t * s) > up + step) return true;
      }
      return false;
    };
    for (let k = 0; k < this.nz; k++) {
      for (let i = 0; i < this.nx; i++) {
        const c = this.cell(i, k);
        const y = this.top[c];
        if (y && shadowed(this.x(i + 0.5), this.z(k + 0.5), y)) this.shade[c] = SHADOW;
      }
    }
  }
  /**
   * Blocks only ever face five ways, so the lie of the slope they are on is painted into them, in six steps: ribs and
   * gullies show from as far off as the mountain does.
   */
  private slope([sx, sy, sz]: readonly [number, number, number]) {
    const { nx, nz, s, top } = this;
    /** The height of a cell, or of the last one before the edge, `y` being that of the one it is asked for. */
    const near = (i: number, k: number, y: number) =>
      top[this.cell(Math.max(0, Math.min(nx - 1, i)), Math.max(0, Math.min(nz - 1, k)))] || y * 0.6;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const c = this.cell(i, k);
        const y = top[c];
        if (!y) continue;
        const u = (near(i - AWAY, k, y) - near(i + AWAY, k, y)) / (2 * AWAY * s);
        const v = (near(i, k - AWAY, y) - near(i, k + AWAY, y)) / (2 * AWAY * s);
        const towards = (u * sx + sy + v * sz) / sy / Math.hypot(1, u, v);
        this.lean[c] = Math.round(Math.max(0.35, Math.min(1.35, towards)) * 5) / 5;
      }
    }
  }
  private paint(kind: number) {
    const { lie, nx, top, row } = this;
    for (let k = 0; k < this.nz; k++) {
      for (let i = 0; i < nx; i++) {
        const c = this.cell(i, k);
        const y = top[c];
        if (!y) continue;
        const x = this.x(i + 0.5);
        const z = this.z(k + 0.5);
        const drop = y - Math.min(top[c - 1], top[c + 1], top[c - row], top[c + row]);
        this.colour[k * nx + i] = lie.top(x, z, y, drop);
        this.kind[k * nx + i] = lie.kind?.(x, z, y) ?? kind;
      }
    }
  }
}
