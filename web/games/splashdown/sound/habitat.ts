// What kind of country each part of the island is, worked out once from the world itself, so that whatever is built
// there sounds of what it is without a list to keep: how far the sea, still water and running water are, what grows,
// and where the things that make a noise stand.
import { clamp } from '../../../kit/math.ts';
import { cast, groundAt, lieAt, type Box, type Car, type World } from '../../../engine/world.ts';

/** Metres to a square of the map. */
export const CELL = 8;
/** Sorts of ground, by what the level says grows on each colour of it (undergrowth.ts). */
const KIND = {
  woods: 'woods',
  needles: 'woods',
  lush: 'open',
  meadow: 'open',
  heath: 'open',
  desert: 'dry',
  dry: 'dry',
  stones: 'rock',
  snow: 'rock',
  pads: 'marsh',
} as const;
export const KINDS = ['woods', 'open', 'dry', 'rock', 'marsh'] as const;
export type Kind = (typeof KINDS)[number];
type Spot = { x: number; y: number; z: number };
/** What stands somewhere and is heard from there. */
export type Things = {
  falls: Spot[];
  geysers: Spot[];
  fires: Spot[];
  mills: Spot[];
  carousels: Spot[];
  /** Its front car. */ coaster: Car | null;
  parrots: Spot[];
};
/** Further than anything here is heard. */
const FAR = 999;

/** What each world was before it was painted for its day, by its ground. */
const plain = new WeakMap<World['terrain'], World>();
/**
 * Says that a world is another one in the colours of a season. What sort of country it is goes by the first, as there
 * are still woods there under the snow.
 */
export function painted(w: World, from: World) {
  plain.set(w.terrain, from);
  return w;
}

export class Habitat {
  readonly things: Things = { falls: [], geysers: [], fires: [], mills: [], carousels: [], coaster: null, parrots: [] };
  private readonly nx: number;
  private readonly nz: number;
  private readonly w: World;
  /** How many metres it is to each sort of water. */
  private readonly sea: Float32Array;
  private readonly still: Float32Array;
  private readonly running: Float32Array;
  /** How much of the ground about is of each kind, 0 to 1. */
  private readonly ground: Record<Kind, Float32Array>;
  constructor(w: World) {
    this.w = w;
    this.nx = Math.ceil(w.w / CELL);
    this.nz = Math.ceil(w.d / CELL);
    const { nx, nz } = this;
    const n = nx * nz;
    const level = w.backdrop.land?.water;
    const map = (v: number) => new Float32Array(n).fill(v);
    this.sea = map(FAR);
    this.still = map(FAR);
    this.running = map(FAR);
    for (const q of w.water) {
      const into = q.flow
        ? this.running
        : q.deep && level !== undefined && Math.abs(q.y - level) < 0.1
          ? this.sea
          : this.still;
      for (let j = Math.max(0, Math.floor((q.z0 + w.d / 2) / CELL)); j < nz && j * CELL - w.d / 2 < q.z1; j++) {
        for (let i = Math.max(0, Math.floor((q.x0 + w.w / 2) / CELL)); i < nx && i * CELL - w.w / 2 < q.x1; i++) {
          // Somewhere in the square that the water covers, and not just the land it runs under.
          const x = clamp((i + 0.5) * CELL - w.w / 2, q.x0 + 0.5, Math.max(q.x0 + 0.5, q.x1 - 0.5));
          const z = clamp((j + 0.5) * CELL - w.d / 2, q.z0 + 0.5, Math.max(q.z0 + 0.5, q.z1 - 0.5));
          if (groundAt(w, x, z) < q.y - 0.15) into[j * nx + i] = 0;
        }
      }
    }
    for (const m of [this.sea, this.still, this.running]) this.spread(m);
    this.ground = Object.fromEntries(KINDS.map(k => [k, map(0)])) as Record<Kind, Float32Array>;
    const {
      undergrowth,
      terrain: { cap },
    } = plain.get(w.terrain) ?? w;
    for (let z = 2; z < w.d; z += 4) {
      for (let x = 2; x < w.w; x += 4) {
        const kind = KIND[undergrowth?.[cap[z * w.w + x]] as keyof typeof KIND];
        if (kind) this.ground[kind][Math.floor(z / CELL) * nx + Math.floor(x / CELL)] += 16 / (CELL * CELL);
      }
    }
    for (const k of KINDS) this.ground[k] = this.blur(this.blur(this.ground[k]));
    this.find();
  }
  /** Fills in how far each square is from the nearest there is any in. */
  private spread(m: Float32Array) {
    const { nx, nz } = this;
    const D = CELL * Math.SQRT2;
    const near = (i: number, j: number, di: number, dj: number, d: number) => {
      const a = i + di;
      const b = j + dj;
      if (a >= 0 && a < nx && b >= 0 && b < nz && m[b * nx + a] + d < m[j * nx + i]) m[j * nx + i] = m[b * nx + a] + d;
    };
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        near(i, j, -1, 0, CELL);
        near(i, j, 0, -1, CELL);
        near(i, j, -1, -1, D);
        near(i, j, 1, -1, D);
      }
    }
    for (let j = nz - 1; j >= 0; j--) {
      for (let i = nx - 1; i >= 0; i--) {
        near(i, j, 1, 0, CELL);
        near(i, j, 0, 1, CELL);
        near(i, j, 1, 1, D);
        near(i, j, -1, 1, D);
      }
    }
  }
  private blur(m: Float32Array) {
    const { nx, nz } = this;
    const out = new Float32Array(m.length);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        let s = 0;
        let n = 0;
        for (let b = Math.max(0, j - 1); b <= Math.min(nz - 1, j + 1); b++) {
          for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) {
            s += m[b * nx + a];
            n++;
          }
        }
        out[j * nx + i] = s / n;
      }
    }
    return out;
  }
  private find() {
    const { things, w } = this;
    for (const b of w.boxes) {
      if (!b.voice && !b.emit && !b.axle) continue;
      const x = (b.x0 + b.x1) / 2;
      const y = (b.y0 + b.y1) / 2;
      const z = (b.z0 + b.z1) / 2;
      if (b.voice === 'falls') apart(things.falls, x, y, z, 6);
      else if (b.emit === 'spray' && b.c === '#fff') apart(things.geysers, x, y, z, 6);
      else if (b.emit === 'embers') apart(things.fires, x, y, z, 4);
      else if (b.emit === 'macaws') apart(things.parrots, x, y, z, 6);
      else if (b.axle) this.turns(b.axle, x, z);
    }
    for (const m of w.marks ?? []) {
      if (m.kind === 'geyser') apart(things.geysers, m.x, m.y + 1, m.z, 6);
    }
    for (const c of w.coaster ?? []) {
      if (!things.coaster || c.offset < things.coaster.offset) things.coaster = c;
    }
  }
  /** What goes round there: a mill's wheel, if there is water by it, or a carousel. */
  private turns(axle: NonNullable<Box['axle']>, x: number, z: number) {
    const { mills, carousels } = this.things;
    if (axle.kind === 'wheel') {
      const water = Math.min(this.far('sea', x, z), this.far('still', x, z), this.far('running', x, z));
      if (water < 9) apart(mills, axle.x, axle.y, axle.z, 12);
    } else if (axle.kind === 'carousel' && axle.lit && axle.bob) apart(carousels, axle.x, axle.y + 2, axle.z, 12);
  }
  private at(m: Float32Array, x: number, z: number) {
    const { nx, nz } = this;
    const u = clamp((x + this.w.w / 2) / CELL - 0.5, 0, nx - 1.001);
    const v = clamp((z + this.w.d / 2) / CELL - 0.5, 0, nz - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = u - i;
    const b = v - j;
    return (
      (m[j * nx + i] * (1 - a) + m[j * nx + i + 1] * a) * (1 - b) +
      (m[(j + 1) * nx + i] * (1 - a) + m[(j + 1) * nx + i + 1] * a) * b
    );
  }
  /** Metres to water of a sort. */
  far(water: 'sea' | 'still' | 'running', x: number, z: number) {
    return this.at(this[water], x, z);
  }
  /** How much of the ground about is of a kind. */
  of(kind: Kind, x: number, z: number) {
    return Math.min(1, this.at(this.ground[kind], x, z));
  }
  /** Which way that water is, as a step along x and z. */
  toward(water: 'sea' | 'still' | 'running', x: number, z: number): [dx: number, dz: number] {
    const m = this[water];
    const dx = this.at(m, x - CELL, z) - this.at(m, x + CELL, z);
    const dz = this.at(m, x, z - CELL) - this.at(m, x, z + CELL);
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }
}
/** Adds a spot to a list, unless it already has one less than `by` metres off. */
function apart(list: Spot[], x: number, y: number, z: number, by: number) {
  if (!list.some(q => Math.hypot(q.x - x, q.z - z) < by)) list.push({ x, y, z });
}
/** Whether somewhere is inside a cave: further down than the land lies there, with a roof over it. */
export const inCave = (w: World, x: number, y: number, z: number) =>
  y < lieAt(w, x, z) - 0.8 && !!cast(w, x, y, z, 0, 1, 0, 22);
