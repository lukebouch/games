// The quickest way from one place to another, node by node.
import { type Base, isLarge, type Ladder } from '../world.ts';
import { inAnyBase, LEAP, MOVES, snugOf, WALK, type Move, type Nav } from './graph.ts';
import { Heap } from './heap.ts';

/** A place to head for, and how to get there from the one before. */
export type Way = { x: number; y: number; z: number; by: Move; low: boolean; ladder: Ladder | null };
/** Somewhere to stay in where they can. */
export type Circle = { x: number; z: number; r: number };

/** How much dearer a step outside a circle to keep in is, as a share of what it would cost. */
export const OUTSIDE = 3;
/** Extra cost for each way on foot missing from a node, as next to a wall or an edge. */
const TIGHT = 0.07;
/** Searches are numbered in 32 bits, and start again before they run out. */
const LAST_GEN = 0xfffffff0;

/**
 * Space for one search at a time, which is a lot to make for each. What is in it for a node only counts if its `stamp`
 * matches this search's `gen`, so nothing has to be cleared between searches.
 */
export type Scratch = {
  g: Float64Array;
  came: Int32Array;
  cameNode: Int32Array;
  stamp: Uint32Array;
  gen: number;
  heap: Heap;
  coarse?: CoarseScratch;
};
export const scratch = (n: Nav): Scratch => ({
  g: new Float64Array(n.x.length),
  came: new Int32Array(n.x.length),
  cameNode: new Int32Array(n.x.length),
  stamp: new Uint32Array(n.x.length),
  gen: 0,
  heap: new Heap(4096),
});
/** The same for a search through regions, and which of them the search through nodes is to keep to. */
export type CoarseScratch = {
  g: Float64Array;
  came: Int32Array;
  done: Uint8Array;
  stamp: Uint32Array;
  gen: number;
  heap: Heap;
  corridor: Uint32Array;
  corridorGen: number;
};
export const coarseScratch = (regions: number): CoarseScratch => ({
  g: new Float64Array(regions),
  came: new Int32Array(regions),
  done: new Uint8Array(regions),
  stamp: new Uint32Array(regions),
  gen: 0,
  heap: new Heap(Math.min(regions, 2048) + 64),
  corridor: new Uint32Array(regions),
  corridorGen: 0,
});
/** The number `by` further on. `stamp` is cleared when they start again. */
export function nextGen(gen: number, by: number, stamp: Uint32Array) {
  if (gen <= LAST_GEN) return gen + by;
  stamp.fill(0);
  return by;
}

/** Only through the regions stamped with `gen`. */
export type Corridor = { regionOf: Int32Array; stamp: Uint32Array; gen: number };
/** Where a search ends: at a node, or as soon as it is in a region, and if `open` with room all round. */
export type Goal = { node: number; region?: number; open?: boolean; x: number; z: number };

/** What has been asked for, for however many searches it takes. */
export class Search {
  /** Nodes looked through so far. */
  looked = 0;
  readonly n: Nav;
  readonly scratch: Scratch;
  readonly snug: Uint8Array;
  /** The other side's base, which is shut to them. */
  readonly shut: Base[];
  readonly keep: Circle | null;
  private readonly most: number;
  /** How much of a hurry it is in to get nearer. At 1 it finds the very quickest way. */
  private readonly haste: number;
  private readonly keepR2: number;
  private goal: Goal = { node: -1, x: 0, z: 0 };
  private corridor: Corridor | null = null;

  constructor(n: Nav, scratch: Scratch, side: number, most: number, keep: Circle | null) {
    this.n = n;
    this.scratch = scratch;
    this.snug = snugOf(n);
    this.shut = side < 0 ? [] : n.world.bases.filter(q => q.side !== side);
    this.most = most;
    this.keep = keep;
    this.keepR2 = keep ? keep.r * keep.r : 0;
    // Over long ways it needn't be quite the quickest, or finding it takes too long, the more so as keeping off walls
    // makes for more to look through.
    this.haste = isLarge(n.world) ? 1.25 : 1;
  }

  /** Standing room on dry ground, with more all round it. */
  isOpen(node: number) {
    const { low, off, wet } = this.n;
    return !low[node] && !off[node] && !wet[node] && this.snug[node] === 0;
  }
  isKeptIn(node: number) {
    return !this.keep || !this.isOutside(this.n.x[node], this.n.z[node]);
  }
  isOutside(x: number, z: number) {
    const dx = x - this.keep!.x;
    const dz = z - this.keep!.z;
    return dx * dx + dz * dz > this.keepR2;
  }

  /** Adds the way there to `out`, and gives back the node it ended at, or -1 if there is no way or it gave up. */
  *run(from: number, goal: Goal, out: Way[], corridor: Corridor | null = null): Generator<void, number> {
    if (from === goal.node) return from;
    const { x, z } = this.n;
    const s = this.scratch;
    // Two numbers each: one for nodes found, and the next for those done with.
    s.gen = nextGen(s.gen, 2, s.stamp);
    this.goal = goal;
    this.corridor = corridor;
    const dx = x[from] - goal.x;
    const dz = z[from] - goal.z;
    s.stamp[from] = s.gen - 1;
    s.g[from] = 0;
    s.heap.size = 0;
    s.heap.push(from, this.haste * Math.sqrt(dx * dx + dz * dz));
    for (;;) {
      const end = this.lookOn(256);
      if (end === GAVE_UP) return -1;
      if (end !== NOT_YET) {
        this.trace(from, end, out);
        return end;
      }
      yield;
    }
  }

  private isGoal(node: number) {
    const { region, open } = this.goal;
    if (region === undefined) return node === this.goal.node;
    return this.corridor!.regionOf[node] === region && (!open || this.isOpen(node));
  }

  /**
   * Looks through that many nodes more, and gives back the one it ends at, if it has got to it. This is most of what
   * robots cost, so it is one plain function with all it needs at hand.
   */
  private lookOn(batch: number): number {
    const { n, scratch: s, corridor, haste, snug } = this;
    const { x, z, first, to, kind, cost } = n;
    const { g, came, cameNode, stamp, heap } = s;
    const { x: goalX, z: goalZ } = this.goal;
    const built = n.shut;
    const keeps = this.keep !== null;
    const guarded = this.shut.length > 0;
    const done = s.gen;
    const found = done - 1;
    let left = batch;
    while (heap.size > 0) {
      const node = heap.pop();
      if (this.isGoal(node)) return node;
      if (stamp[node] === done) continue;
      stamp[node] = done;
      if (++this.looked > this.most) return GAVE_UP;
      for (let e = first[node], end = first[node + 1]; e < end; e++) {
        if (kind[e] === LEAP) continue;
        const next = to[e];
        if (corridor && corridor.stamp[corridor.regionOf[next]] !== corridor.gen) continue;
        if (stamp[next] === done || (built && built[next])) continue;
        // A little dearer close to walls, so ways keep off them and round corners rather than scrape them.
        let far = g[node] + cost[e] + (kind[e] === WALK ? TIGHT * snug[next] : 0);
        if (keeps && this.isOutside(x[next], z[next])) far += cost[e] * OUTSIDE;
        if (stamp[next] === found && far >= g[next]) continue;
        if (guarded && inAnyBase(this.shut, x[next], n.y[next], z[next])) continue;
        stamp[next] = found;
        g[next] = far;
        came[next] = e;
        cameNode[next] = node;
        const dx = x[next] - goalX;
        const dz = z[next] - goalZ;
        heap.push(next, far + haste * Math.sqrt(dx * dx + dz * dz));
      }
      if (--left <= 0) return NOT_YET;
    }
    return GAVE_UP;
  }

  /** Adds the way the search came. */
  private trace(from: number, end: number, out: Way[]) {
    const { x, y, z, kind, duck, via, world } = this.n;
    const { came, cameNode } = this.scratch;
    const ways: Way[] = [];
    for (let node = end; node !== from; node = cameNode[node]) {
      const e = came[node];
      const ladder = via[e] >= 0 ? world.ladders[via[e]] : null;
      ways.push({ x: x[node], y: y[node], z: z[node], by: MOVES[kind[e]], low: !!duck[e], ladder });
    }
    for (let i = ways.length - 1; i >= 0; i--) out.push(ways[i]);
  }
}
const GAVE_UP = -1;
const NOT_YET = -2;
