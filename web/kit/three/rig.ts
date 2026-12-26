// Places turned boxes in space, for the 3D scene and for the tutorial's drawings alike.

/** Three axes and a place, column by column. */
export type Frame = Float64Array;
/** Draws a box `w` by `h` by `d` about the middle of a frame. */
export type Put = (m: Frame, w: number, h: number, d: number, c: string) => void;
/** How many can be pushed at once. */
const DEPTH = 24;

export class Rig {
  m: Frame = new Float64Array(12);
  put: Put;
  /** Always false: every shape is drawn as a box. */
  readonly smooth: boolean = false;
  private stack = Array.from({ length: DEPTH }, () => new Float64Array(12));
  private n = 0;
  private t: Frame = new Float64Array(12);
  constructor(put: Put) {
    this.put = put;
    this.reset();
  }
  reset() {
    this.n = 0;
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
    if (x === 0 && y === 0 && z === 0) {
      this.put(this.m, w, h, d, c);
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
    this.put(t, w, h, d, c);
    return this;
  }
  /** A ball that fills a box. Like the rest of these it is drawn as just that box, so its name only says what it is. */
  ball(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    return this.box(w, h, d, c, x, y, z);
  }
  /** A box as round as it can be. */
  pill(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, _taper = 1) {
    return this.box(w, h, d, c, x, y, z);
  }
  /** A box with rounded corners. */
  soft(w: number, h: number, d: number, c: string, x: number, y: number, z: number, _round: number, _taper = 1) {
    return this.box(w, h, d, c, x, y, z);
  }
  /** A can standing along y. */
  can(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, _taper = 1, _round = 0.18) {
    return this.box(w, h, d, c, x, y, z);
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
    this.box(t, t, l + t * 0.5, c);
    return this.pop();
  }
}
