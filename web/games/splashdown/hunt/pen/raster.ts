// Flat shapes filled into buffers, the nearest of them winning, without the graphics card.

/** What a surface is, for how it is drawn. */
export const SKY = 0;
export const WALL = 1;
export const LEAF = 2;
export const LAND = 3;
export const WATER = 4;

/** The widest angle between two sides of a shape too thin to fill. */
const THIN = 1e-7;

export class Raster {
  /** For each dot, one over how far off what is there is, which way it faces, how light it is, and what it is. */
  readonly near: Float32Array;
  readonly face: Uint8Array;
  readonly tone: Uint8Array;
  readonly kind: Uint8Array;
  /** One more than the box it is of, or 0. */
  readonly part: Uint32Array;
  /** The shape being filled: across, down, and one over how far off (or for a shade, how near the sun). */
  readonly px = new Float64Array(12);
  readonly py = new Float64Array(12);
  readonly pz = new Float64Array(12);
  readonly w: number;
  readonly h: number;
  /** How `pz` changes a dot across and a dot down in the shape being filled. */
  private slopeX = 0;
  private slopeY = 0;
  constructor(w: number, h: number, full: boolean) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.near = new Float32Array(n);
    this.face = new Uint8Array(full ? n : 0);
    this.tone = new Uint8Array(full ? n : 0);
    this.kind = new Uint8Array(full ? n : 0);
    this.part = new Uint32Array(full ? n : 0);
  }
  /** Finds the plane it lies in, from whichever corner makes the widest angle. False if it has none. */
  private tilt(n: number): boolean {
    const { px, py, pz } = this;
    let best = THIN;
    for (let i = 1; i < n - 1; i++) {
      const ax = px[i] - px[0];
      const ay = py[i] - py[0];
      const az = pz[i] - pz[0];
      const bx = px[i + 1] - px[0];
      const by = py[i + 1] - py[0];
      const bz = pz[i + 1] - pz[0];
      const det = ax * by - ay * bx;
      if (Math.abs(det) > best) {
        best = Math.abs(det);
        this.slopeX = (az * by - bz * ay) / det;
        this.slopeY = (bz * ax - az * bx) / det;
      }
    }
    return best > THIN;
  }
  /** Fills the shape of the first `n` corners. With SKY for its kind, only how near it is goes down. */
  fill(n: number, face: number, tone: number, kind: number, part: number) {
    if (!this.tilt(n)) return;
    const { px, py, pz, w, h, near, slopeX, slopeY } = this;
    const full = kind !== SKY;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      if (py[i] < y0) y0 = py[i];
      if (py[i] > y1) y1 = py[i];
    }
    const top = Math.max(0, Math.ceil(y0 - 0.5));
    const end = Math.min(h - 1, Math.floor(y1 - 0.5));
    for (let y = top; y <= end; y++) {
      const middle = y + 0.5;
      let left = Infinity;
      let right = -Infinity;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const a = py[i];
        const b = py[j];
        if (a === b || (middle < a && middle < b) || (middle > a && middle > b)) continue;
        const x = px[i] + ((px[j] - px[i]) * (middle - a)) / (b - a);
        if (x < left) left = x;
        if (x > right) right = x;
      }
      const from = Math.max(0, Math.ceil(left - 0.5));
      const to = Math.min(w - 1, Math.floor(right - 0.5));
      let z = pz[0] + slopeX * (from + 0.5 - px[0]) + slopeY * (middle - py[0]);
      for (let x = from, o = y * w + from; x <= to; x++, o++, z += slopeX) {
        if (z > near[o]) {
          near[o] = z;
          if (full) {
            this.face[o] = face;
            this.tone[o] = tone;
            this.kind[o] = kind;
            this.part[o] = part;
          }
        }
      }
    }
  }
}
