// The line a railway runs along: where it goes, what lies along it, and every column of ground near it.
import type { Kit } from '../../../../engine/kit.ts';

export const BALLAST = '#a39d92';
export const PLANKS = ['#8a5b36', '#7d5130', '#946540'];
export const STONE = ['#b9b4a8', '#a9a498', '#c6c1b4', '#9f9a8f'];
export const LANTERN = '#ffe28a';
/** How far out a deck reaches, and a refuge, in metres from the middle of the line. */
export const DECK = 1.95;
export const BAY = 3.7;
/** How far from the line's middle the ground is looked at, for whatever is fitted to it. */
const NEAR = 6.6;

type Flags = Parameters<Kit['deco']>[7];
export type Point = readonly [x: number, y: number, z: number];
/** What carries it over water, sand and roads: piles are timber too, in shallow water. */
export const LOOKS = ['stone', 'timber', 'pile', 'iron'] as const;
export type Look = (typeof LOOKS)[number];
/** Every point of the line two metres from the last, each an x, how high the bed is and a z. */
type Keys = readonly (readonly [x: number, y: number, z: number])[];
export type Bridge = readonly [from: number, length: number, look: number];
export type Tunnel = readonly [from: number, length: number];
/** `side` is 1 to the right of the line, or -1. */
export type Refuge = readonly [at: number, side: number];
/** Where a cave dug after it opens into a tunnel. */
export type Way = readonly [at: number, side: number, width: number];
export type Crossing = readonly [at: number, width: number, gates?: number];
export type Places = {
  bridges: readonly Bridge[];
  tunnels: readonly Tunnel[];
  refuges: readonly Refuge[];
  crossings: readonly Crossing[];
  ways: readonly Way[];
  /** Where a bridge stands on something. */
  legs: readonly number[];
};
/** A column of ground near it: `s` metres along the line, `off` to the right of it, and `y` the height of the bed. */
export type Cell = { x: number; z: number; s: number; off: number; y: number };

/** A beam from one point to another, `w` across and `h` thick. */
export function beam(k: Kit, a: Point, b: Point, w: number, h: number, c: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const flat = Math.hypot(dx, dz);
  const length = Math.hypot(flat, dy);
  if (flat < 0.02) k.deco(w, length, h, c, a[0], Math.min(a[1], b[1]), a[2]);
  else
    k.deco(length, h, w, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, (a[2] + b[2]) / 2, {
      ry: Math.atan2(-dz, dx),
      rz: Math.atan2(dy, flat),
    });
}

export class Line {
  readonly k: Kit;
  readonly keys: Keys;
  readonly places: Places;
  /** How long it is all the way round, in metres. */
  readonly length: number;
  readonly cells: ReadonlyMap<string, Cell>;

  constructor(k: Kit, keys: Keys, places: Places) {
    this.k = k;
    this.keys = keys;
    this.places = places;
    this.length = keys.length * 2;
    this.cells = this.cellsNear();
  }

  private key(i: number) {
    return this.keys[i % this.keys.length];
  }

  wrap(s: number) {
    return ((s % this.length) + this.length) % this.length;
  }

  /** Whether that is on a stretch of it, or no more than `slack` beyond its ends. */
  within(s: number, [from, length]: readonly number[], slack = 0) {
    return this.wrap(s - from + slack) <= length + 2 * slack;
  }

  /** How far apart two places along it are, the shorter way round. */
  apart(a: number, b: number) {
    return Math.min(this.wrap(a - b), this.wrap(b - a));
  }

  /** Where the line is `s` metres along it, and which way it goes there. */
  on(s: number) {
    const u = this.wrap(s) / 2;
    const i = Math.floor(u) % this.keys.length;
    const t = u - Math.floor(u);
    const before = this.key(i + this.keys.length - 1);
    const a = this.key(i);
    const b = this.key(i + 1);
    const after = this.key(i + 2);
    const headingA = [b[0] - before[0], b[2] - before[2]];
    const headingB = [after[0] - a[0], after[2] - a[2]];
    const dx = headingA[0] + (headingB[0] - headingA[0]) * t;
    const dz = headingA[1] + (headingB[1] - headingA[1]) * t;
    const l = Math.hypot(dx, dz);
    return {
      x: a[0] + (b[0] - a[0]) * t,
      y: a[1] + (b[1] - a[1]) * t,
      z: a[2] + (b[2] - a[2]) * t,
      dx: dx / l,
      dz: dz / l,
    };
  }

  /** A point beside it: how far to the right, and how high over the bed. */
  by(s: number, off: number, up = 0): Point {
    const p = this.on(s);
    return [p.x - p.dz * off, p.y + up, p.z + p.dx * off];
  }

  /**
   * A box that goes along with the line: how long, high and wide, how far to the right and how high its foot is over
   * the bed.
   */
  put(l: number, h: number, w: number, c: string, s: number, off: number, up: number, f?: Flags) {
    const [x, y, z] = this.by(s, off, up);
    const { dx, dz } = this.on(s);
    this.k.deco(l, h, w, c, x, y, z, { ry: Math.atan2(-dz, dx), ...f });
  }

  /** A beam between two points beside it, each how far along, how far to the right and how high over the bed. */
  beam(a: Point, b: Point, w: number, h: number, c: string) {
    beam(this.k, this.by(...a), this.by(...b), w, h, c);
  }

  bridge(s: number) {
    return this.places.bridges.find(q => this.within(s, q));
  }

  tunnel(s: number) {
    return this.places.tunnels.find(q => this.within(s, q));
  }

  /** Whether there is a refuge to stand in on that side. */
  refuge({ s, off }: Cell) {
    return this.places.refuges.some(([at, side]) => this.apart(s, at) < 1.4 && off * side > 0);
  }

  cell(x: number, z: number) {
    return this.cells.get(`${x},${z}`);
  }

  private cellsNear() {
    const cells = new Map<string, Cell>();
    this.keys.forEach((a, i) => {
      const b = this.key(i + 1);
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const l = Math.hypot(dx, dz);
      for (let z = Math.floor(Math.min(a[2], b[2]) - NEAR); z < Math.max(a[2], b[2]) + NEAR; z++) {
        for (let x = Math.floor(Math.min(a[0], b[0]) - NEAR); x < Math.max(a[0], b[0]) + NEAR; x++) {
          const u = x + 0.5 - a[0];
          const v = z + 0.5 - a[2];
          const t = Math.min(1, Math.max(0, (u * dx + v * dz) / (l * l)));
          const side = (dx * v - dz * u) / l;
          const far = Math.hypot(u - dx * t, v - dz * t);
          if (far > NEAR) continue;
          const was = cells.get(`${x},${z}`);
          if (!was || Math.abs(was.off) > far)
            cells.set(`${x},${z}`, { x, z, s: (i + t) * 2, off: side < 0 ? -far : far, y: a[1] + (b[1] - a[1]) * t });
        }
      }
    });
    return cells;
  }
}
