// Places turned boxes in space, for the 3D scene and for the tutorial's drawings alike.

/** Three axes and a place, column by column. */
export type Frame = Float64Array;
/**
 * Draws a box `w` by `h` by `d` about the middle of a frame. What draws smooth shapes (shapes.ts) goes by the rest too:
 * the kind, how round it is, and how wide its top is next to its bottom.
 */
export type Put = (
  m: Frame,
  w: number,
  h: number,
  d: number,
  c: string,
  kind?: number,
  round?: number,
  taper?: number,
) => void;
const DEPTH = 24;
const BOX = 0;
const BALL = 1;
const CAN = 2;
const BONE = 3;
const RING = 4;
const FILL = 5;
const DOME = 6;

export class Rig {
  m: Frame = new Float64Array(12);
  put: Put;
  /** Whether what draws them makes smooth shapes, for a model that is put together otherwise then. */
  smooth = false;
  /** How thick a line goes round what is added while it is set, for a model that asks for one itself. */
  edge = 0;
  /**
   * What is smaller than this, in metres, is left out while it is set. For a model far off, which would only be
   * speckled by its buttons.
   */
  least = 0;
  /** Whether what is drawn is so far off that it does with a few big shapes, for a model to go by. */
  far = false;
  /** How many have been added since `reset`, for whatever draws them to put one over another where they lie level. */
  nth = 0;
  private stack = Array.from({ length: DEPTH }, () => new Float64Array(12));
  private n = 0;
  private t: Frame = new Float64Array(12);
  constructor(put: Put) {
    this.put = put;
    this.reset();
  }
  reset() {
    this.n = this.nth = 0;
    const m = this.m;
    m[0] = 1;
    m[1] = 0;
    m[2] = 0;
    m[3] = 0;
    m[4] = 1;
    m[5] = 0;
    m[6] = 0;
    m[7] = 0;
    m[8] = 1;
    m[9] = 0;
    m[10] = 0;
    m[11] = 0;
    return this;
  }
  push() {
    this.stack[this.n++].set(this.m);
    return this;
  }
  pop() {
    this.m.set(this.stack[--this.n]);
    return this;
  }
  move(x: number, y: number, z: number) {
    const m = this.m;
    m[9] += m[0] * x + m[3] * y + m[6] * z;
    m[10] += m[1] * x + m[4] * y + m[7] * z;
    m[11] += m[2] * x + m[5] * y + m[8] * z;
    return this;
  }
  scale(k: number) {
    const m = this.m;
    m[0] *= k;
    m[1] *= k;
    m[2] *= k;
    m[3] *= k;
    m[4] *= k;
    m[5] *= k;
    m[6] *= k;
    m[7] *= k;
    m[8] *= k;
    return this;
  }
  private spin(a: number, b: number, r: number) {
    if (r === 0) return this;
    const m = this.m;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const p0 = m[a];
    const q0 = m[b];
    const p1 = m[a + 1];
    const q1 = m[b + 1];
    const p2 = m[a + 2];
    const q2 = m[b + 2];
    m[a] = p0 * c + q0 * s;
    m[b] = q0 * c - p0 * s;
    m[a + 1] = p1 * c + q1 * s;
    m[b + 1] = q1 * c - p1 * s;
    m[a + 2] = p2 * c + q2 * s;
    m[b + 2] = q2 * c - p2 * s;
    return this;
  }
  rx(r: number) {
    return this.spin(3, 6, r);
  }
  ry(r: number) {
    return this.spin(6, 0, r);
  }
  rz(r: number) {
    return this.spin(0, 3, r);
  }
  /** By its middle. */
  box(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.shape(w, h, d, c, x, y, z);
  }
  /**
   * A ball stretched to fill a box, by its middle. Like the rest of these it is just that box to whatever draws no
   * smooth shapes.
   */
  ball(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.shape(w, h, d, c, x, y, z, BALL);
  }
  /** A box as round as it can be: with two sides alike, a pill along the third. */
  pill(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, taper = 1) {
    return this.shape(w, h, d, c, x, y, z, BOX, 1, taper);
  }
  /** A box with corners as round as you say, 0 to 1, and its top as wide as `taper` of its bottom. */
  soft(w: number, h: number, d: number, c: string, x: number, y: number, z: number, round: number, taper = 1) {
    return this.shape(w, h, d, c, x, y, z, BOX, round, taper);
  }
  /** A can standing along y. A `taper` of 0 makes a cone of it. */
  can(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, taper = 1, round = 0.18) {
    return this.shape(w, h, d, c, x, y, z, CAN, round, taper);
  }
  /**
   * From one point to another, `a` thick at the first and `b` at the second, and round at both ends so that the next
   * one along joins it. `flat` is how deep it is next to how wide.
   */
  bone(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    a: number,
    b: number,
    c: string,
    flat = 1,
  ): this {
    // The shape is thickest at its bottom.
    if (b > a) return this.bone(bx, by, bz, ax, ay, az, b, a, c, flat);
    const x = bx - ax;
    const y = by - ay;
    const z = bz - az;
    const l = Math.hypot(x, y, z) || 1e-6;
    const k = (b - a) / 4;
    this.push()
      .move((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
      .ry(Math.atan2(-x, -z))
      .rx(Math.asin(y / l) - Math.PI / 2);
    this.shape(a, l + (a + b) / 2, a * flat, c, 0, k, 0, BONE, 1, b / a);
    return this.pop();
  }
  /** A ring lying flat, `h` thick and `w` by `d` across outside. */
  ring(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.shape(w, h, d, c, x, y, z, RING);
  }
  /**
   * A bottle lying along z, round at both ends, of which only what is below `level` is there, from -1 at its bottom to
   * 1 at its top.
   */
  fill(w: number, h: number, d: number, c: string, x: number, y: number, z: number, level: number) {
    return this.shape(w, h, d, c, x, y, z, FILL, 1, level);
  }
  /** The top half of a ball on a flat bottom, by the middle of that. */
  dome(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.shape(w, h, d, c, x, y + h / 2, z, DOME);
  }
  private shape(
    w: number,
    h: number,
    d: number,
    c: string,
    x: number,
    y: number,
    z: number,
    kind?: number,
    round?: number,
    taper?: number,
  ) {
    if (this.least && Math.max(w, h, d) * Math.hypot(this.m[0], this.m[1], this.m[2]) < this.least) return this;
    if (x === 0 && y === 0 && z === 0) {
      this.put(this.m, w, h, d, c, kind, round, taper);
      return this;
    }
    const { m, t } = this;
    t[0] = m[0];
    t[1] = m[1];
    t[2] = m[2];
    t[3] = m[3];
    t[4] = m[4];
    t[5] = m[5];
    t[6] = m[6];
    t[7] = m[7];
    t[8] = m[8];
    t[9] = m[9] + m[0] * x + m[3] * y + m[6] * z;
    t[10] = m[10] + m[1] * x + m[4] * y + m[7] * z;
    t[11] = m[11] + m[2] * x + m[5] * y + m[8] * z;
    this.put(t, w, h, d, c, kind, round, taper);
    return this;
  }
  /** By the middle of its bottom. */
  up(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.box(w, h, d, c, x, y + h / 2, z);
  }
  /** From one point to another. */
  limb(ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number, c: string) {
    const x = bx - ax;
    const y = by - ay;
    const z = bz - az;
    const l = Math.hypot(x, y, z) || 1;
    this.push()
      .move((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
      .ry(Math.atan2(-x, -z))
      .rx(Math.asin(y / l));
    this.pill(t, t, l + t * 0.5, c);
    return this.pop();
  }
}
