// Scenery kilometres off, as one plain mesh for each way you can look: blocks turned any way, and land cut into blocks.
// Nothing here ever lies just in front of something else: this far off the graphics card can't tell which of two faces
// a metre apart is nearer.
import { rgb } from '../../kit/three/color.ts';
import { Rig, type Frame } from '../../kit/three/rig.ts';
import { hash } from '../kit.ts';
import { PLAIN } from './finish.ts';
import { drawLand } from './ground.ts';
import { type Lie, Relief } from './relief.ts';

export { FALL, GLASS, GLOW, ICE, LAVA, PLAIN } from './finish.ts';

/**
 * Four corners to a face, with no index, as every four are alike. `tint` is the root of the colour, and `light` the
 * finish, how open it is and how much sun gets there.
 */
export type Far = { pos: Float32Array; nor: Int8Array; tint: Uint8Array; light: Uint8Array };

/**
 * Where anyone can ever look from, in metres from the middle: the plane on its way in, and the mirror in the water, as
 * far under it as the eye is over it.
 */
const EYE = { x: 720, z: 680, y: 430 };

export class Sheet {
  private n = 0;
  private cap = 1024;
  private pos = new Float32Array(this.cap * 12);
  private nor = new Int8Array(this.cap * 16);
  private tint = new Uint8Array(this.cap * 16);
  private light = new Uint8Array(this.cap * 16);
  /** Places and turns whatever is put down. */
  readonly rig = new Rig((m, w, h, d, c) => this.block(m, w, h, d, c));
  /** The finish of what is put down next, and how much sun it gets. */
  kind = PLAIN;
  sunlit = 1;
  private sun: readonly [number, number, number];
  constructor(sun: readonly [number, number, number]) {
    this.sun = sun;
  }
  get faces() {
    return this.n;
  }

  private grow() {
    this.cap *= 2;
    const g = <T extends Float32Array | Int8Array | Uint8Array>(o: T, n: T) => {
      n.set(o as never);
      return n;
    };
    this.pos = g(this.pos, new Float32Array(this.cap * 12));
    this.nor = g(this.nor, new Int8Array(this.cap * 16));
    this.tint = g(this.tint, new Uint8Array(this.cap * 16));
    this.light = g(this.light, new Uint8Array(this.cap * 16));
  }
  /**
   * A face from a corner along `u` and then `v`, which it faces out from between (u × v). `lo` and `hi` are how open it
   * is along the near edge and the far one. Left out if nobody could ever see it.
   */
  private face(
    ax: number,
    ay: number,
    az: number,
    ux: number,
    uy: number,
    uz: number,
    vx: number,
    vy: number,
    vz: number,
    c: readonly number[],
    kind: number,
    lo: number,
    hi: number,
    sun: number,
  ) {
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l;
    ny /= l;
    nz /= l;
    if (Math.abs(nx) * EYE.x + Math.abs(ny) * EYE.y + Math.abs(nz) * EYE.z <= nx * ax + ny * ay + nz * az) return;
    if (this.n === this.cap) this.grow();
    const p = this.n * 12;
    const o = this.n * 16;
    const { pos, nor, tint, light } = this;
    this.n++;
    pos[p] = ax;
    pos[p + 1] = ay;
    pos[p + 2] = az;
    pos[p + 3] = ax + ux;
    pos[p + 4] = ay + uy;
    pos[p + 5] = az + uz;
    pos[p + 6] = ax + ux + vx;
    pos[p + 7] = ay + uy + vy;
    pos[p + 8] = az + uz + vz;
    pos[p + 9] = ax + vx;
    pos[p + 10] = ay + vy;
    pos[p + 11] = az + vz;
    const r = Math.sqrt(c[0]) * 255 + 0.5;
    const g = Math.sqrt(c[1]) * 255 + 0.5;
    const b = Math.sqrt(c[2]) * 255 + 0.5;
    for (let i = 0; i < 4; i++) {
      const q = o + i * 4;
      nor[q] = Math.round(nx * 127);
      nor[q + 1] = Math.round(ny * 127);
      nor[q + 2] = Math.round(nz * 127);
      tint[q] = r;
      tint[q + 1] = g;
      tint[q + 2] = b;
      tint[q + 3] = 255;
      light[q] = kind;
      light[q + 1] = (i < 2 ? lo : hi) * 255;
      light[q + 2] = sun * 255;
    }
  }
  private block(m: Frame, w: number, h: number, d: number, c: string) {
    const col = rgb(c);
    const a = [m[0] * w, m[1] * w, m[2] * w];
    const b = [m[3] * h, m[4] * h, m[5] * h];
    const e = [m[6] * d, m[7] * d, m[8] * d];
    const x = m[9];
    const y = m[10];
    const z = m[11];
    const k = this.kind;
    const s = this.sunlit;
    // The corner each face starts from is worked out from its middle, half of each side back.
    const at = (u: number[], v: number[], n: number[], t: 1 | -1, lo: number, hi: number) =>
      this.face(
        x + (n[0] * t - u[0] - v[0]) / 2,
        y + (n[1] * t - u[1] - v[1]) / 2,
        z + (n[2] * t - u[2] - v[2]) / 2,
        u[0],
        u[1],
        u[2],
        v[0],
        v[1],
        v[2],
        col,
        k,
        lo,
        hi,
        s,
      );
    at(e, a, b, 1, 1, 1);
    at(a, e, b, -1, 0.62, 0.62);
    at(a, b, e, 1, 0.84, 1);
    const back = (v: number[]) => [-v[0], -v[1], -v[2]];
    at(back(a), b, e, -1, 0.84, 1);
    at(back(e), b, a, 1, 0.84, 1);
    at(e, b, a, -1, 0.84, 1);
  }
  /** Lays land down where the rig is, and says how high it came out anywhere on it. */
  land(lie: Lie) {
    const m = this.rig.m.slice();
    // Towards the sun, as the land itself lies.
    const scale = Math.hypot(m[0], m[1], m[2]) || 1;
    const sx = (this.sun[0] * m[0] + this.sun[2] * m[2]) / scale;
    const sz = (this.sun[0] * m[6] + this.sun[2] * m[8]) / scale;
    const land = new Relief(lie, [sx, this.sun[1], sz], this.kind);
    drawLand(land, this.kind, (x, y, z, u, v, c, kind, lo, hi, sun) =>
      this.face(
        m[9] + m[0] * x + m[3] * y + m[6] * z,
        m[10] + m[1] * x + m[4] * y + m[7] * z,
        m[11] + m[2] * x + m[5] * y + m[8] * z,
        m[0] * u[0] + m[3] * u[1] + m[6] * u[2],
        m[1] * u[0] + m[4] * u[1] + m[7] * u[2],
        m[2] * u[0] + m[5] * u[1] + m[8] * u[2],
        m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
        m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
        m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
        rgb(c),
        kind,
        lo,
        hi,
        sun,
      ),
    );
    return land.height;
  }
  done(): Far {
    const n = this.n;
    return {
      pos: this.pos.slice(0, n * 12),
      nor: this.nor.slice(0, n * 16),
      tint: this.tint.slice(0, n * 16),
      light: this.light.slice(0, n * 16),
    };
  }
}
/** One of several, by chance, the same each time for the same place. */
export const pick = (x: number, z: number, n: number, ...c: string[]) =>
  c[Math.floor(hash(Math.round(x), Math.round(z), n) * c.length)];
