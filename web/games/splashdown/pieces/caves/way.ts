// What caves have in common, on land and under the sea: a way from mouth to mouth that bends as it pleases, the columns
// of ground dug out along it, and the walls round those.
import type { Kit } from '../../../../engine/kit.ts';

/** A point of a way: x, how high the floor is there, z, how wide it is and how high its roof is over the floor. */
export type Key = readonly [x: number, y: number, z: number, wide: number, high: number, ...more: number[]];
/** A column dug out: its floor and roof, `off` from the middle of the way, `r` half how wide it is there, `u` along it. */
export type Column = {
  x: number;
  z: number;
  y: number;
  to: number;
  off: number;
  r: number;
  u: number;
  roofed: boolean;
};

export const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** How thick the sheets of its walls are. */
export const SHEET = 0.08;

export const toHalf = (n: number) => Math.round(n * 2) / 2;

export class Way<C extends Column = Column> {
  readonly k: Kit;
  readonly keys: readonly Key[];
  readonly length: number;
  /** How far along it each key is, in metres. */
  protected readonly run = [0];
  protected readonly columns = new Map<string, C>();

  constructor(k: Kit, keys: readonly Key[]) {
    this.k = k;
    this.keys = keys;
    for (let i = 1; i < keys.length; i++)
      this.run.push(this.run[i - 1] + Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][2] - keys[i - 1][2]));
    this.length = this.run[this.run.length - 1];
  }

  /** The column whose corner that is. */
  at(x: number, z: number) {
    return this.columns.get(`${x},${z}`);
  }

  /** The column a point is in. */
  under(x: number, z: number) {
    return this.at(Math.floor(x), Math.floor(z));
  }

  all() {
    return this.columns.values();
  }

  /** What it is like `u` metres along, as a key. */
  along(u: number) {
    const { keys, run } = this;
    let i = 1;
    while (i < keys.length - 1 && run[i] < u) i++;
    const t = Math.min(1, Math.max(0, (u - run[i - 1]) / (run[i] - run[i - 1])));
    return keys[i - 1].map((a, n) => a + (keys[i][n] - a) * t);
  }

  /** Which way it goes on from `x`, `z`, which is `u` along it. */
  heading(u: number, x: number, z: number) {
    const [toX, , toZ] = this.along(u + 0.5);
    const l = Math.hypot(toX - x, toZ - z) || 1;
    return { dx: (toX - x) / l, dz: (toZ - z) / l, alongX: Math.abs(toX - x) > Math.abs(toZ - z) };
  }

  /** How much wider or narrower than its key it may be there: the mouths keep to theirs. */
  protected wildness(u: number) {
    return Math.min(1, Math.min(u, this.length - u) / 5);
  }

  /** Every column that could be in it. */
  protected *near(): Generator<[x: number, z: number]> {
    const xs = this.keys.map(q => q[0]);
    const zs = this.keys.map(q => q[2]);
    const most = Math.max(...this.keys.map(q => q[3])) / 2 + 1;
    for (let x = Math.floor(Math.min(...xs) - most); x < Math.max(...xs) + most; x++) {
      for (let z = Math.floor(Math.min(...zs) - most); z < Math.max(...zs) + most; z++) yield [x, z];
    }
  }

  protected add(c: C) {
    this.columns.set(`${c.x},${c.z}`, c);
  }

  /** No roof over a corner of a cutting, nor a slit of sky in a roof. */
  protected tidyRoofs() {
    for (const c of this.all()) {
      const beside = SIDES.map(([i, j]) => this.at(c.x + i, c.z + j)).filter(q => q !== undefined);
      const alone = beside.length > 2 && beside.every(q => q.roofed !== c.roofed);
      if (alone && this.k.surface(c.x, c.z) - c.y > 3.1) c.roofed = !c.roofed;
    }
  }

  dig(c: C, floor: string, roof: string) {
    const { k } = this;
    k.sink(c.x, c.z, c.x + 1, c.z + 1, c.y, floor);
    if (c.roofed) k.roof(c.x, c.z, c.x + 1, c.z + 1, undefined, roof, this.underRoof(c));
  }

  /** Where the roof over a column begins. */
  underRoof(c: C) {
    return Math.min(c.to, this.k.surface(c.x, c.z) - 0.6);
  }

  /**
   * Each stretch of wall that goes on alike, as the column it begins at, how many it is long and the side it is on.
   * `wallOf` gives a number to tell one wall from another by, or 0 where a column has none on that side.
   */
  *walls(wallOf: (c: C, i: number, j: number) => number): Generator<Wall<C>> {
    for (const [i, j] of SIDES) {
      for (const c of this.all()) {
        const wall = wallOf(c, i, j);
        const before = i ? this.at(c.x, c.z - 1) : this.at(c.x - 1, c.z);
        if (!wall || (before && wallOf(before, i, j) === wall)) continue;
        const goesOn = (n: number) => {
          const next = this.at(c.x + (i ? 0 : n), c.z + (i ? n : 0));
          return next && wallOf(next, i, j) === wall;
        };
        let length = 1;
        while (goesOn(length)) length++;
        yield { c, wall, length, i, j };
      }
    }
  }

  /** How far it is from the middle of the way to somewhere by its wall, `nx`, `nz` being the way to that. */
  outToWall(x: number, z: number, nx: number, nz: number, wide: number) {
    let r = 0;
    while (r < wide && this.under(x + nx * (r + 0.4), z + nz * (r + 0.4))) r += 0.2;
    return r;
  }

  /** The columns no further than `deep` in from a mouth, the first mouth with `end` -1 and the last with 1. */
  mouth(end: number, deep: number) {
    const inside = [...this.all()].filter(c => c.roofed);
    const outermost = [...inside].sort((a, b) => end * (b.u - a.u))[0];
    return outermost ? inside.filter(c => Math.abs(c.u - outermost.u) < deep) : [];
  }
}

export type Wall<C> = { c: C; wall: number; length: number; i: number; j: number };
/** One sheet of a wall, `y` its foot, `h` high and `t` thick. */
export function sheet<C extends Column>(k: Kit, wall: Wall<C>, y: number, h: number, t: number, colour: string) {
  const { c, length, i, j } = wall;
  if (i) k.deco(t, h, length, colour, c.x + 0.5 + i * (0.5 - t / 2), y, c.z + length / 2);
  else k.deco(length, h, t, colour, c.x + length / 2, y, c.z + 0.5 + j * (0.5 - t / 2));
}

/** A tooth of stone hanging from the roof, never low enough to knock a head on, nor right by a wall. */
export function stalactite(k: Kit, c: Column, stone: readonly string[], chance: (n: number) => number) {
  if (c.r - c.off <= 0.6) return;
  const x = c.x + 0.5;
  const z = c.z + 0.5;
  const l = Math.min(c.to - c.y - 2.2, 0.5 + 1.4 * chance(12));
  if (l <= 0.3) return;
  k.deco(0.42, l * 0.45, 0.42, stone[0], x, c.to - l * 0.45, z, { ry: chance(13) });
  k.deco(0.26, l * 0.4, 0.26, stone[1], x, c.to - l * 0.8, z, { ry: chance(13) });
  k.deco(0.12, l * 0.3, 0.12, stone[1], x, c.to - l, z);
}
