// A map's nav in the rough: patches of ground that can be walked all over, and the ways between them. The way across a
// large map is found here first (path.ts), and then node by node only near it.
import { grown, NARROW, type Ids } from './arrays.ts';
import { inBase, DROP, HOP, LEAP, snugOf, WADING, WALK, type Nav } from './graph.ts';

/** Patches of places that can all be walked to from each other, in one square of the grid and all of one sort. */
export type Regions = {
  count: number;
  regionOf: Ids;
  x: Float64Array;
  z: Float64Array;
  /** The most open node near the middle of each. */
  rep: Int32Array;
  /** Whose bases it is in, a bit for each side. */
  baseMask: Uint8Array;
  first: Int32Array;
  to: Int32Array;
  cost: Float64Array;
};

/** How many columns of the grid the squares are across. */
const SQUARE = 8;
/** On a map with fewer nodes than this, regions don't save anything. */
export const REGION_MIN_NODES = 4096;

const regionsMap = new WeakMap<Nav, Regions>();

/** Makes them in slices, once for every room. */
export function* regionSteps(n: Nav): Generator<void, Regions> {
  if (n.of) return yield* regionSteps(n.of);
  const made = regionsMap.get(n);
  if (made) return made;

  const sorts = new Sorts(n);
  for (let k = 0; k < n.nz; k += 8) {
    sorts.sortRows(k, Math.min(n.nz, k + 8));
    yield;
  }
  const patches = new Patches(n, sorts);
  for (let node = 0; node < n.count; node += 2048) {
    patches.gather(node, Math.min(n.count, node + 2048));
    yield;
  }
  const borders = new Borders(n, patches);
  for (let r = 0; r < patches.count; r += 256) {
    borders.cross(r, Math.min(patches.count, r + 256));
    yield;
  }
  borders.first[patches.count] = borders.count;

  const { count } = patches;
  const regions: Regions = {
    count,
    regionOf: count > NARROW ? patches.regionOf : new Uint16Array(patches.regionOf),
    x: patches.x.slice(0, count),
    z: patches.z.slice(0, count),
    rep: patches.rep.slice(0, count),
    baseMask: patches.baseMask.slice(0, count),
    first: borders.first,
    to: borders.to.slice(0, borders.count),
    cost: borders.cost.slice(0, borders.count),
  };
  regionsMap.set(n, regions);
  return regions;
}

/** What a region is all of: the square each node is in, and whether it is low, wet and in a base. */
class Sorts {
  readonly square: Int32Array;
  /** Low in the first bit, wet in the second, and then whose bases. */
  readonly sort: Uint8Array;
  private readonly n: Nav;
  constructor(n: Nav) {
    this.n = n;
    this.square = new Int32Array(n.count);
    this.sort = new Uint8Array(n.count);
  }
  sortRows(from: number, end: number) {
    const { n } = this;
    const { nx, column, low, wet } = n;
    const { bases } = this.n.world;
    const across = Math.ceil(nx / SQUARE);
    for (let k = from; k < end; k++) {
      for (let i = 0; i < nx; i++) {
        const square = ((k / SQUARE) | 0) * across + ((i / SQUARE) | 0);
        for (let node = column[k * nx + i]; node < column[k * nx + i + 1]; node++) {
          let sides = 0;
          for (let b = 0; b < bases.length; b++) {
            if (inBase(bases[b], n.x(node), n.y(node), n.z(node))) sides |= 1 << bases[b].side;
          }
          this.square[node] = square;
          this.sort[node] = low[node] | (wet[node] << 1) | (sides << 2);
        }
      }
    }
  }
}

class Patches {
  count = 0;
  x: Float64Array;
  z: Float64Array;
  rep: Int32Array;
  baseMask: Uint8Array;
  /** How much dearer it is to go through than dry ground upright. */
  factor: Float32Array;
  /** The nodes of each, as the last one found and, for each node, the one found before it, or -1. */
  last: Int32Array;
  readonly before: Int32Array;
  readonly regionOf: Int32Array;

  private readonly n: Nav;
  private readonly sorts: Sorts;
  private readonly snug: Uint8Array;
  private queue = new Int32Array(256);

  constructor(n: Nav, sorts: Sorts) {
    this.n = n;
    this.sorts = sorts;
    this.snug = snugOf(n);
    this.regionOf = new Int32Array(n.count).fill(-1);
    this.before = new Int32Array(n.count);
    const capacity = Math.max(64, Math.ceil(n.count / 32));
    this.x = new Float64Array(capacity);
    this.z = new Float64Array(capacity);
    this.rep = new Int32Array(capacity);
    this.baseMask = new Uint8Array(capacity);
    this.factor = new Float32Array(capacity);
    this.last = new Int32Array(capacity);
  }
  private grow() {
    const capacity = this.x.length * 2;
    this.x = grown(this.x, capacity);
    this.z = grown(this.z, capacity);
    this.rep = grown(this.rep, capacity);
    this.baseMask = grown(this.baseMask, capacity);
    this.factor = grown(this.factor, capacity);
    this.last = grown(this.last, capacity);
  }

  /** Puts every node from one to another in a region, along with whatever else is in it. */
  gather(from: number, end: number) {
    for (let node = from; node < end; node++) {
      if (this.regionOf[node] === -1) this.start(node);
    }
  }
  private start(node: number) {
    if (this.count === this.x.length) this.grow();
    const r = this.count++;
    const size = this.spread(node, r);
    const { n } = this;
    let sumX = 0;
    let sumZ = 0;
    for (let q = 0; q < size; q++) {
      sumX += n.x(this.queue[q]);
      sumZ += n.z(this.queue[q]);
    }
    this.x[r] = sumX / size;
    this.z[r] = sumZ / size;
    this.last[r] = this.queue[size - 1];
    this.baseMask[r] = this.sorts.sort[node] >> 2;
    this.factor[r] = (n.low[node] ? 2 : 1) * (n.wet[node] ? WADING : 1);
    this.rep[r] = this.mostOpen(size, this.x[r], this.z[r]);
  }
  /** Spreads a region from a node as far as it goes. Leaves its nodes in the queue, and says how many there are. */
  private spread(node: number, r: number) {
    const { n, regionOf, before } = this;
    const { square, sort } = this.sorts;
    const crouched = n.low[node] === 1;
    let size = 1;
    this.queue[0] = node;
    regionOf[node] = r;
    before[node] = -1;
    for (let q = 0; q < size; q++) {
      const at = this.queue[q];
      const c = n.columnOf(at);
      for (let e = n.first(at), end = n.end(at); e < end; e++) {
        const next = n.to(c, e);
        if (regionOf[next] !== -1 || square[next] !== square[node] || sort[next] !== sort[node]) continue;
        // Both ways, or not all of it could be got to from all of it.
        if (!this.walks(e, crouched) || !this.walksTo(next, at, end - 1 - e, crouched)) continue;
        regionOf[next] = r;
        before[next] = this.queue[size - 1];
        if (size === this.queue.length) this.queue = grown(this.queue, size * 2);
        this.queue[size++] = next;
      }
    }
    return size;
  }
  private walks(way: number, crouched: boolean) {
    return this.n.kind(way) === WALK && (crouched || !this.n.ducks(way));
  }
  /** `nth` is which of its ways that is likely to be: in the open the way back is as far from the last as this is on. */
  private walksTo(from: number, node: number, nth: number, crouched: boolean) {
    const { n } = this;
    const c = n.columnOf(from);
    const first = n.first(from);
    const end = n.end(from);
    const likely = first + nth;
    if (likely < end && this.walks(likely, crouched) && n.to(c, likely) === node) return true;
    for (let e = first; e < end; e++) {
      if (this.walks(e, crouched) && n.to(c, e) === node) return true;
    }
    return false;
  }
  private mostOpen(size: number, middleX: number, middleZ: number) {
    const { n } = this;
    let best = this.queue[0];
    let least = Infinity;
    for (let q = 0; q < size; q++) {
      const node = this.queue[q];
      const dx = n.x(node) - middleX;
      const dz = n.z(node) - middleZ;
      const score = (n.off[node] ? 1000 : 0) + this.snug[node] * 100 + dx * dx + dz * dz;
      if (score < least) {
        least = score;
        best = node;
      }
    }
    return best;
  }
}

/** The ways out of each region into others, one to each that can be got to. */
class Borders {
  count = 0;
  readonly first: Int32Array;
  to: Int32Array;
  cost: Float64Array;
  private readonly n: Nav;
  private readonly patches: Patches;
  /** For each region, which one last found a way into it, and that way. */
  private readonly foundBy: Int32Array;
  private readonly wayTo: Int32Array;

  constructor(n: Nav, patches: Patches) {
    this.n = n;
    this.patches = patches;
    this.first = new Int32Array(patches.count + 1);
    this.foundBy = new Int32Array(patches.count).fill(-1);
    this.wayTo = new Int32Array(patches.count);
    const capacity = Math.max(64, patches.count * 8);
    this.to = new Int32Array(capacity);
    this.cost = new Float64Array(capacity);
  }
  /** Finds the ways out of the regions from one to another. */
  cross(from: number, end: number) {
    const { x, z, factor } = this.patches;
    for (let r = from; r < end; r++) {
      this.first[r] = this.count;
      this.findOut(r);
      for (let e = this.first[r]; e < this.count; e++) {
        const other = this.to[e];
        const dx = x[other] - x[r];
        const dz = z[other] - z[r];
        this.cost[e] += Math.sqrt(dx * dx + dz * dz) * 0.5 * (factor[r] + factor[other]);
      }
    }
  }
  private findOut(r: number) {
    const { n } = this;
    const { last, before, regionOf } = this.patches;
    for (let node = last[r]; node !== -1; node = before[node]) {
      const c = n.columnOf(node);
      for (let e = n.first(node), end = n.end(node); e < end; e++) {
        const next = n.to(c, e);
        const other = regionOf[next];
        if (n.kind(e) !== LEAP && other !== r) this.keep(r, other, this.extra(node, next, e));
      }
    }
  }
  /** What a way costs over walking as far. */
  private extra(node: number, to: number, way: number) {
    const { n } = this;
    const kind = n.kind(way);
    if (kind === WALK) return n.ducks(way) && !n.low[node] && !n.low[to] ? 1 : 0;
    const cost = n.cost(way);
    return kind === HOP || kind === DROP ? Math.max(0, cost - n.cell) : cost;
  }
  private keep(r: number, other: number, extra: number) {
    if (this.foundBy[other] === r) {
      const way = this.wayTo[other];
      if (extra < this.cost[way]) this.cost[way] = extra;
      return;
    }
    if (this.count === this.to.length) {
      const capacity = Math.ceil(this.to.length * 1.5);
      this.to = grown(this.to, capacity);
      this.cost = grown(this.cost, capacity);
    }
    this.foundBy[other] = r;
    this.wayTo[other] = this.count;
    this.to[this.count] = other;
    this.cost[this.count] = extra;
    this.count++;
  }
}
