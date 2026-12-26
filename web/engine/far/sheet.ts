// Scenery kilometres off, as one plain mesh for each way you can look: blocks turned any way, and land cut into blocks.
// Nothing here ever lies just in front of something else: this far off the graphics card can't tell which of two faces
// a metre apart is nearer.
import { rgb } from '../../kit/three/color.ts';
import { Rig, type Frame } from '../../kit/three/rig.ts';
import { hash } from '../kit.ts';

/**
 * What a face is made of, for its finish (look.ts): stone and leaves, windows, falling water, what shines by itself,
 * running lava, steam or cloud, and snow and ice, which stay cold in the warmest sun.
 */
export const PLAIN = 0;
export const GLASS = 1;
export const FALL = 2;
export const GLOW = 3;
export const LAVA = 4;
export const SOFT = 5;
export const ICE = 6;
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

/**
 * Land cut into blocks `s` across, whose edges lie on whole multiples of it, on a rectangle `w` by `d` about the
 * middle.
 */
export type Lie = {
  w: number;
  d: number;
  s: number;
  /** What heights are rounded to. */ step?: number;
  /** How high it stands above the sea. 0 or less is open sea. */ high(x: number, z: number): number;
  /** Where it ends below, for what hangs in the air or has a hole through it. */ low?(x: number, z: number): number;
  /** The colour on top. `drop` is how far down the lowest of its neighbours is. */ top(
    x: number,
    z: number,
    y: number,
    drop: number,
  ): string;
  /** The colour of a cliff at `y`, and how high each band of colour is, if it has any. */ side(
    x: number,
    z: number,
    y: number,
    drop: number,
  ): string;
  band?: number;
  /** What its top is made of, if not of what the rest is. */ kind?(x: number, z: number, y: number): number;
  /** Without the white water round its foot. */ dry?: boolean;
};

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
  land(l: Lie) {
    const { s, step = s / 2 } = l;
    const nx = 2 * Math.ceil(l.w / s / 2);
    const nz = 2 * Math.ceil(l.d / s / 2);
    const W = nx + 2;
    const top = new Float32Array(W * (nz + 2));
    const low = new Float32Array(W * (nz + 2));
    const m = this.rig.m.slice();
    const X = (i: number) => (i - nx / 2) * s;
    const Z = (k: number) => (k - nz / 2) * s;
    const cell = (i: number, k: number) => (k + 1) * W + i + 1;
    let most = 0;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const x = X(i + 0.5);
        const z = Z(k + 0.5);
        const y = Math.max(0, Math.round(l.high(x, z) / step) * step);
        const u = y > 0 && l.low ? Math.max(0, Math.round(l.low(x, z) / step) * step) : 0;
        top[cell(i, k)] = y > u ? y : 0;
        low[cell(i, k)] = y > u ? u : 0;
        most = Math.max(most, y);
      }
    }
    const height = (x: number, z: number) => {
      const i = Math.floor(x / s + nx / 2);
      const k = Math.floor(z / s + nz / 2);
      return i < 0 || k < 0 || i >= nx || k >= nz ? 0 : top[cell(i, k)];
    };
    // Towards the sun, as the land itself lies.
    const g = Math.hypot(m[0], m[1], m[2]) || 1;
    const sx = (this.sun[0] * m[0] + this.sun[2] * m[2]) / g;
    const sz = (this.sun[0] * m[6] + this.sun[2] * m[8]) / g;
    const sy = this.sun[1];
    const flat = Math.hypot(sx, sz) || 1;
    const shade = new Float32Array(W * (nz + 2)).fill(1);
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const y = top[cell(i, k)];
        if (!y) continue;
        let open = 1;
        for (let t = 1.4; t < 40 && open; t += t < 8 ? 1 : 2.5) {
          const up = y + (t * s * sy) / flat;
          if (up > most) break;
          if (height(X(i + 0.5) + (sx / flat) * t * s, Z(k + 0.5) + (sz / flat) * t * s) > up + step) open = 0;
        }
        shade[cell(i, k)] = open ? 1 : 0.18;
      }
    }
    // Blocks only ever face five ways, so the lie of the slope they are on is painted into them, in six steps: ribs and
    // gullies show from as far off as the mountain does.
    const lean = new Float32Array(W * (nz + 2)).fill(1);
    const away = 2;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const c = cell(i, k);
        const y = top[c];
        if (!y) continue;
        const h = (a: number, b: number) =>
          top[cell(Math.max(0, Math.min(nx - 1, a)), Math.max(0, Math.min(nz - 1, b)))] || y * 0.6;
        const u = (h(i - away, k) - h(i + away, k)) / (2 * away * s);
        const v = (h(i, k - away) - h(i, k + away)) / (2 * away * s);
        lean[c] = Math.round(Math.max(0.35, Math.min(1.35, (u * sx + sy + v * sz) / sy / Math.hypot(1, u, v))) * 5) / 5;
      }
    }
    const face = (
      x: number,
      y: number,
      z: number,
      u: readonly number[],
      v: readonly number[],
      c: string,
      kind: number,
      lo: number,
      hi: number,
      sun: number,
    ) =>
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
      );
    const open = (slope: number) => 0.62 + 0.38 * Math.min(1, slope);
    // Tops, as few and as large as they can be.
    const dropOf = (i: number, k: number) => {
      const c = cell(i, k);
      return top[c] - Math.min(top[c - 1], top[c + 1], top[c - W], top[c + W]);
    };
    const col: string[] = [];
    const what = new Uint8Array(nx * nz);
    const done = new Uint8Array(nx * nz);
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const y = top[cell(i, k)];
        if (!y) continue;
        col[k * nx + i] = l.top(X(i + 0.5), Z(k + 0.5), y, dropOf(i, k));
        what[k * nx + i] = l.kind?.(X(i + 0.5), Z(k + 0.5), y) ?? this.kind;
      }
    }
    const same = (i: number, k: number, j: number, n: number) =>
      !done[n * nx + j] &&
      top[cell(j, n)] === top[cell(i, k)] &&
      shade[cell(j, n)] === shade[cell(i, k)] &&
      lean[cell(j, n)] === lean[cell(i, k)] &&
      col[n * nx + j] === col[k * nx + i] &&
      what[n * nx + j] === what[k * nx + i];
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const y = top[cell(i, k)];
        if (!y || done[k * nx + i]) continue;
        let i1 = i + 1;
        let k1 = k + 1;
        while (i1 < nx && same(i, k, i1, k)) i1++;
        out: while (k1 < nz) {
          for (let j = i; j < i1; j++) {
            if (!same(i, k, j, k1)) break out;
          }
          k1++;
        }
        for (let n = k; n < k1; n++) {
          for (let j = i; j < i1; j++) done[n * nx + j] = 1;
        }
        face(
          X(i),
          y,
          Z(k),
          [0, 0, (k1 - k) * s],
          [(i1 - i) * s, 0, 0],
          col[k * nx + i],
          what[k * nx + i],
          open(lean[cell(i, k)]),
          open(lean[cell(i, k)]),
          shade[cell(i, k)] * Math.min(1, lean[cell(i, k)]),
        );
      }
    }
    // Undersides.
    if (l.low) {
      for (let k = 0; k < nz; k++) {
        for (let i = 0; i < nx; i++) {
          const u = low[cell(i, k)];
          if (u > 0)
            face(X(i), u, Z(k), [s, 0, 0], [0, 0, s], l.side(X(i + 0.5), Z(k + 0.5), u, 99), this.kind, 0.8, 0.8, 0);
        }
      }
    }
    // Sides, along each edge in runs. Bands of colour cut them across.
    const wall = (i: number, k: number, di: number, dk: number, len: number, y0: number, y1: number, lit: number) => {
      const c0 = cell(i, k);
      const drop = top[c0] - top[cell(i + di, k + dk)];
      const x = X(i + 0.5);
      const z = Z(k + 0.5);
      const band = l.band ?? 1e9;
      const hot = what[k * nx + i] === LAVA;
      const u = dk ? [len * s * dk, 0, 0] : [0, 0, -len * s * di];
      const x0 = di ? X(i + (di > 0 ? 1 : 0)) : X(dk > 0 ? i : i + len);
      const z0 = dk ? Z(k + (dk > 0 ? 1 : 0)) : Z(di > 0 ? k + len : k);
      const bit = (a: number, b: number, c: string, kind: number) => {
        const o = (y: number) =>
          open(lean[c0]) * (0.8 + 0.2 * Math.min(1, (y - y0) / Math.max(1, Math.min(y1 - y0, s * 3))));
        face(x0, a, z0, u, [0, b - a, 0], c, kind, o(a), o(b), lit);
      };
      let a = y0;
      if (!l.dry && y0 === 0) {
        a = Math.min(y1, s * 0.14);
        bit(0, a, '#eef8f8', PLAIN);
      }
      while (a < y1 - 1e-6) {
        const b = Math.min(y1, (Math.floor(a / band + 1e-6) + 1) * band);
        bit(a, b, hot ? col[k * nx + i] : l.side(x, z, (a + b) / 2, drop), hot ? LAVA : this.kind);
        a = b;
      }
    };
    for (const [di, dk] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const outer = dk ? nz : nx;
      const inner = dk ? nx : nz;
      const I = (p: number, q: number) => (dk ? q : p);
      const K = (p: number, q: number) => (dk ? p : q);
      for (let p = 0; p < outer; p++) {
        for (const upper of l.low ? [true, false] : [true]) {
          let from = -1;
          let y0 = 0;
          let y1 = 0;
          let lit = 0;
          let slope = 0;
          let tag = '';
          const end = (q: number) => {
            if (from >= 0) wall(I(p, from), K(p, from), di, dk, q - from, y0, y1, lit);
            from = -1;
          };
          for (let q = 0; q < inner; q++) {
            const i = I(p, q);
            const k = K(p, q);
            const c = cell(i, k);
            const n = cell(i + di, k + dk);
            // What of this side the next block along doesn't hide: above it, and below it.
            const a = upper ? Math.max(low[c], top[n]) : low[c];
            const b = upper ? top[c] : Math.min(top[c], low[n]);
            if (b <= a || (!upper && low[n] <= 0)) {
              end(q);
              continue;
            }
            const t =
              l.side(I(p, q) * s - (nx * s) / 2 + s / 2, K(p, q) * s - (nz * s) / 2 + s / 2, (a + b) / 2, b - a) +
              what[k * nx + i];
            if (
              from < 0 ||
              a !== y0 ||
              b !== y1 ||
              shade[c] !== lit ||
              lean[c] !== slope ||
              t !== tag ||
              q - from > 5
            ) {
              end(q);
              from = q;
              y0 = a;
              y1 = b;
              lit = shade[c];
              slope = lean[c];
              tag = t;
            }
          }
          end(inner);
        }
      }
    }
    return height;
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
