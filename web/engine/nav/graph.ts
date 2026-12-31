// The ways about a map as a graph: standing places on a grid, and the ways between them.
import { HALF, STEP_UP } from '../numbers.ts';
import type { Base, Ladder, World } from '../world.ts';
import { grown, NARROW, type Ids } from './arrays.ts';
import { DUCK, KIND, LEVEL, type KeptWays } from './sets.ts';

export type Move = 'walk' | 'jump' | 'drop' | 'ladder' | 'leap' | 'lift';
/** What each number that `Nav.kind` gives means. */
export const MOVES: Move[] = ['walk', 'jump', 'drop', 'ladder', 'leap', 'lift'];
export const WALK = 0;
export const HOP = 1;
export const DROP = 2;
export const LADDER = 3;
export const LEAP = 4;
export const LIFT = 5;

/** What a nav is made of. */
type Made = {
  world: World;
  grid: { cell: number; nx: number; nz: number };
  count: number;
  /** Which column of the grid each place is in, along each axis, and how high it is, as a number in `heights`. */
  xi: Ids;
  zi: Ids;
  yi: Ids;
  heights: Float64Array;
  low: Uint8Array;
  off: Uint8Array;
  wet: Uint8Array;
  column: Int32Array;
  ways: KeptWays;
  climbs: ReadonlyMap<number, readonly number[]>;
};

/**
 * Standing places on a grid, numbered from 0 to `count` - 1, and the ways between them. Those out of a place are the
 * numbers from `first(place)` to `end(place)` - 1. How it is all kept is nobody else's business: a map can have a
 * million places, and each of the server's threads has its own (sets.ts).
 */
export class Nav {
  readonly world: World;
  readonly cell: number;
  readonly nx: number;
  readonly nz: number;
  readonly count: number;
  /** Only room to crouch, only meant as scenery, and in water deep enough to wade. */
  readonly low: Uint8Array;
  readonly off: Uint8Array;
  readonly wet: Uint8Array;
  /** Places in a column of the grid, lowest first: column[c] to column[c + 1] - 1. */
  readonly column: Int32Array;
  /**
   * For one match with more on its map than the map has: the map's own nav, all of whose ways this one shares, and
   * which of its places are built over (guide.ts builtOver).
   */
  readonly of?: Nav;
  readonly shut?: Uint8Array;

  private readonly made: Made;
  private readonly ox: number;
  private readonly oz: number;
  private readonly xi: Ids;
  private readonly zi: Ids;
  private readonly yi: Ids;
  private readonly heights: Float64Array;
  private readonly set: Ids;
  private readonly firsts: Int32Array;
  private readonly overs: Int32Array;
  private readonly whats: Int32Array;
  private readonly costs: Float64Array;

  constructor(made: Made, of?: Nav) {
    const { grid, ways } = made;
    this.made = made;
    this.world = made.world;
    this.cell = grid.cell;
    this.nx = grid.nx;
    this.nz = grid.nz;
    this.count = made.count;
    this.low = made.low;
    this.off = made.off;
    this.wet = made.wet;
    this.column = made.column;
    this.of = of;
    this.shut = of && new Uint8Array(made.count);
    this.ox = gridStart(grid.nx, grid.cell);
    this.oz = gridStart(grid.nz, grid.cell);
    this.xi = made.xi;
    this.zi = made.zi;
    this.yi = made.yi;
    this.heights = made.heights;
    this.set = ways.set;
    this.firsts = ways.first;
    this.overs = ways.over;
    this.whats = ways.what;
    this.costs = ways.cost;
  }

  x(place: number): number {
    return this.ox + this.xi[place] * this.cell;
  }
  y(place: number): number {
    return this.heights[this.yi[place]];
  }
  z(place: number): number {
    return this.oz + this.zi[place] * this.cell;
  }
  at(place: number): Spot {
    return { x: this.x(place), y: this.y(place), z: this.z(place) };
  }
  /** The column of the grid a place is in. */
  columnOf(place: number): number {
    return this.zi[place] * this.nx + this.xi[place];
  }

  first(place: number): number {
    return this.firsts[this.set[place]];
  }
  end(place: number): number {
    return this.firsts[this.set[place] + 1];
  }
  /** Where a way out of a place in that column goes. Many places share a way, and each goes somewhere else by it. */
  to(column: number, way: number): number {
    return this.column[column + this.overs[way]] + (this.whats[way] >> LEVEL);
  }
  kind(way: number): number {
    return this.whats[way] & KIND;
  }
  cost(way: number): number {
    return this.costs[way];
  }
  /** Whether it is only by crouching. */
  ducks(way: number): boolean {
    return (this.whats[way] & DUCK) !== 0;
  }
  /** Whether a place has a way, other than a running jump, to that place of a column, from the lowest up. */
  leads(place: number, column: number, level: number): boolean {
    const over = column - this.columnOf(place);
    for (let way = this.first(place), end = this.end(place); way < end; way++) {
      if (this.overs[way] !== over || this.whats[way] >> LEVEL !== level) continue;
      if (this.kind(way) !== LEAP) return true;
    }
    return false;
  }
  /** The places with a way up a ladder to each place there is one to. */
  get climbs(): ReadonlyMap<number, readonly number[]> {
    return this.made.climbs;
  }
  ladder(way: number): Ladder | null {
    const l = this.made.ways.ladder.get(way);
    return l === undefined ? null : this.world.ladders[l];
  }

  /**
   * The same for one match on `world`, with none of its places shut yet. They may be moved up to any of `floors`, with
   * `raise`, and then are out of the water.
   */
  over(world: World, floors: readonly number[]): Nav {
    const { yi, heights, wet, off } = this;
    const all = grown(heights, heights.length + floors.length);
    all.set(floors, heights.length);
    return new Nav(
      {
        ...this.made,
        world,
        off: off.slice(),
        ...(floors.length && {
          wet: wet.slice(),
          yi: all.length > NARROW ? new Int32Array(yi) : yi.slice(),
          heights: all,
        }),
      },
      this,
    );
  }
  /** Moves a place up to the floor with that number. */
  raise(place: number, floor: number) {
    this.yi[place] = this.of!.heights.length + floor;
    this.wet[place] = 0;
  }
}
export type Spot = { x: number; y: number; z: number };

/** Two heights or places less than this apart are the same one. */
export const E = 1e-4;
/** How much dearer a step in water is than one on dry ground. */
export const WADING = 2.5;
/** The most a height differs between two places a body walks between. */
export const WALKABLE = STEP_UP + E;

/** Where the first column of a grid that is centred on the map stands, along either axis. */
export const gridStart = (count: number, cell: number) => (-(count - 1) * cell) / 2;

/** Runs something that works in slices to its end. */
export const drain = <T>(steps: Generator<void, T>): T => {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
};

/** Whether a body at a place is in a base, or against its walls. */
export const inBase = (b: Base, x: number, y: number, z: number) =>
  x > b.x0 - HALF && x < b.x1 + HALF && z > b.z0 - HALF && z < b.z1 + HALF && y > b.y0 - 0.5 && y < b.y1;
export function inAnyBase(bases: readonly Base[], x: number, y: number, z: number) {
  for (let i = 0; i < bases.length; i++) {
    if (inBase(bases[i], x, y, z)) return true;
  }
  return false;
}

/** Where a body stands against the rungs. */
export const foot = (l: Ladder): [x: number, z: number] => [
  againstRungs(l.nx, l.x0, l.x1),
  againstRungs(l.nz, l.z0, l.z1),
];
function againstRungs(facing: number, lo: number, hi: number) {
  if (facing > 0) return lo + HALF + 0.005;
  return facing < 0 ? hi - HALF - 0.005 : (lo + hi) / 2;
}

/**
 * How many of the eight ways on foot are missing from each node, as next to a wall or an edge. Kept apart from the nav,
 * and shared by every nav made from it.
 */
const snugs = new WeakMap<Nav, Uint8Array>();
export const keepSnug = (n: Nav, snug: Uint8Array) => snugs.set(n, snug);
export const snugOf = (n: Nav): Uint8Array => snugs.get(n.of ?? n)!;

/**
 * The node feet at a place are standing on, or the nearest within a metre or so, of those `ok` allows if given. -1 if
 * there is none.
 */
export function nodeAt(n: Nav, x: number, y: number, z: number, reach = 1.5, ok?: Uint8Array): number {
  const ci = Math.round((x - gridStart(n.nx, n.cell)) / n.cell);
  const ck = Math.round((z - gridStart(n.nz, n.cell)) / n.cell);
  const r = Math.ceil(reach / n.cell);
  let best = -1;
  let nearest = Infinity;
  for (let k = Math.max(0, ck - r); k <= Math.min(n.nz - 1, ck + r); k++) {
    for (let i = Math.max(0, ci - r); i <= Math.min(n.nx - 1, ci + r); i++) {
      const c = k * n.nx + i;
      for (let node = n.column[c]; node < n.column[c + 1]; node++) {
        const up = n.y(node) - y;
        const d = Math.hypot(n.x(node) - x, n.z(node) - z) + Math.abs(up) * heightWeight(up);
        if (d < nearest && Math.abs(up) < 6 && (!ok || ok[node]) && !n.shut?.[node]) {
          nearest = d;
          best = node;
        }
      }
    }
  }
  return best;
}
/** Another floor is further away than it is high: it can't be stepped up to, and is a fall down to. */
function heightWeight(up: number) {
  if (up > STEP_UP) return 6;
  return up < -2.5 ? 4 : 1.2;
}

/** The nodes of the grid column at a place, as the first and one past the last, or none off the grid. */
export function columnAt(n: Nav, x: number, z: number): [number, number] {
  const i = Math.round((x - gridStart(n.nx, n.cell)) / n.cell);
  const k = Math.round((z - gridStart(n.nz, n.cell)) / n.cell);
  if (i < 0 || k < 0 || i >= n.nx || k >= n.nz) return [0, 0];
  return [n.column[k * n.nx + i], n.column[k * n.nx + i + 1]];
}

/** Every node on the grid from `x0`, `z0` to `x1`, `z1`. */
export function eachNode(n: Nav, x0: number, z0: number, x1: number, z1: number, visit: (node: number) => void) {
  const ox = gridStart(n.nx, n.cell);
  const oz = gridStart(n.nz, n.cell);
  const i0 = Math.max(0, Math.ceil((x0 - ox) / n.cell));
  const i1 = Math.min(n.nx - 1, Math.floor((x1 - ox) / n.cell));
  const k0 = Math.max(0, Math.ceil((z0 - oz) / n.cell));
  const k1 = Math.min(n.nz - 1, Math.floor((z1 - oz) / n.cell));
  if (i0 > i1) return;
  for (let k = k0; k <= k1; k++) {
    const row = k * n.nx;
    for (let node = n.column[row + i0]; node < n.column[row + i1 + 1]; node++) visit(node);
  }
}
