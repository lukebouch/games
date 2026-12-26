// Where a sketch is drawn from, and what comes into the picture there.
import { Raster } from './raster.ts';

/**
 * An eye, the way it looks, how much it takes in (the tangent of half its height), and where the cross goes on the
 * ground.
 */
export type Aim = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  wide: number;
  cross: { x: number; y: number; z: number };
  /** Which paper, and how the hand shook. */ seed: number;
};
/** How near anything is drawn, in metres. */
const NEAR = 0.35;

export class Eye {
  readonly aim: Aim;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Dots to a metre, a metre off. */
  readonly zoom: number;
  /** The tangent of half of how much it takes in from side to side. */
  readonly half: number;
  /** How far off anything is looked at, in metres. */
  readonly far: number;
  /** Ahead of it, to the right and up. Yaw 0 looks north and grows to the left, as people's do. */
  readonly fx: number;
  readonly fy: number;
  readonly fz: number;
  readonly rx: number;
  readonly rz: number;
  readonly ux: number;
  readonly uy: number;
  readonly uz: number;
  readonly page: Raster;
  /** The corners of a side about to be drawn, along those three. */
  private readonly qx = new Float64Array(8);
  private readonly qy = new Float64Array(8);
  private readonly qz = new Float64Array(8);
  /** How much further out something round may be than its middle and still be seen, by how big it is. */
  private readonly slack: number;
  constructor(aim: Aim, w: number, h: number, far: number) {
    this.aim = aim;
    this.x = aim.x;
    this.y = aim.y;
    this.z = aim.z;
    this.far = far;
    this.zoom = h / 2 / aim.wide;
    this.half = (aim.wide * w) / h;
    const cy = Math.cos(aim.yaw);
    const sy = Math.sin(aim.yaw);
    const cp = Math.cos(aim.pitch);
    const sp = Math.sin(aim.pitch);
    this.fx = -sy * cp;
    this.fy = sp;
    this.fz = -cy * cp;
    this.rx = cy;
    this.rz = -sy;
    this.ux = sy * sp;
    this.uy = cp;
    this.uz = cy * sp;
    this.page = new Raster(w, h, true);
    this.slack = Math.sqrt(1 + this.half * this.half + aim.wide * aim.wide);
  }
  /** Sets a corner of the side about to be drawn. */
  corner(i: number, x: number, y: number, z: number) {
    const a = x - this.x;
    const b = y - this.y;
    const c = z - this.z;
    this.qx[i] = a * this.rx + c * this.rz;
    this.qy[i] = a * this.ux + b * this.uy + c * this.uz;
    this.qz[i] = a * this.fx + b * this.fy + c * this.fz;
  }
  /** Draws a side of four corners, cut off where it comes too near. */
  draw(face: number, tone: number, kind: number, part: number) {
    const { qx, qy, qz, zoom, page } = this;
    const { px, py, pz, w, h } = page;
    if (!(qz[0] > NEAR || qz[1] > NEAR || qz[2] > NEAR || qz[3] > NEAR)) return;
    let m = 0;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const was = qz[j] > NEAR;
      const is = qz[i] > NEAR;
      if (was !== is) {
        const t = (NEAR - qz[j]) / (qz[i] - qz[j]);
        const iz = 1 / NEAR;
        px[m] = w / 2 + (qx[j] + (qx[i] - qx[j]) * t) * iz * zoom;
        py[m] = h / 2 - (qy[j] + (qy[i] - qy[j]) * t) * iz * zoom;
        pz[m++] = iz;
      }
      if (is) {
        const iz = 1 / qz[i];
        px[m] = w / 2 + qx[i] * iz * zoom;
        py[m] = h / 2 - qy[i] * iz * zoom;
        pz[m++] = iz;
      }
    }
    page.fill(m, face, tone, kind, part);
  }
  /** Whether something round is in the picture at all, and big enough in it to matter: `least` dots. */
  sees(x: number, y: number, z: number, r: number, least: number) {
    const a = x - this.x;
    const b = y - this.y;
    const c = z - this.z;
    const far = a * this.fx + b * this.fy + c * this.fz;
    if (far < -r || far > this.far + r || r * this.zoom < least * Math.max(1, far)) return false;
    return (
      Math.abs(a * this.rx + c * this.rz) < far * this.half + r * this.slack + 1 &&
      Math.abs(a * this.ux + b * this.uy + c * this.uz) < far * this.aim.wide + r * this.slack + 1
    );
  }
}
