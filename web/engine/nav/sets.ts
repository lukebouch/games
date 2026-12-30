// The ways out of every place, with sets of them that are the same kept once.
//
// A large field has nine million ways between a million places, but most places have the same ways out as thousands of
// others once each is said by how many columns over it goes. So only a few tens of thousands of sets are kept, and for
// each place which one it has. The ways of a set stay in the order they were found, as that settles ties in a search.
import { grown, NARROW, type Ids } from './arrays.ts';

/**
 * A way in 32 bits: how many columns over it goes in the top 16, which place of that column it goes to in the next 8,
 * its kind in the bottom 3, and whether it is only by crouching just over that.
 */
export const overOf = (way: number) => way >> 16;
export const levelOf = (way: number) => (way >> 8) & 255;
export const KIND = 7;
export const DUCK = 8;
function pack(over: number, level: number, kind: number) {
  // Wrong ways would be worse than none. The widest leap over rows of the grid is 7 down, so this takes a field over
  // 2 km across, or 257 floors.
  if (over !== (over << 16) >> 16 || level > 255)
    throw new Error(`The map is too big for robots: a way goes ${over} columns over, to place ${level} of its column`);
  return (over << 16) | (level << 8) | kind;
}

/** Those out of place i are first[set[i]] to first[set[i] + 1] - 1. */
export type KeptWays = {
  set: Ids;
  first: Int32Array;
  way: Int32Array;
  cost: Float64Array;
  /** Which ladder, for those up one. */
  ladder: ReadonlyMap<number, number>;
};

/** Takes the ways out of one place after another. */
export class Sets {
  private set: Ids;
  private count = 0;
  private ways = 0;
  private first = new Int32Array(1024);
  private way = new Int32Array(8192);
  private cost = new Float64Array(8192);
  private readonly ladder = new Map<number, number>();
  private hash = new Int32Array(1024);
  /** One more than a set at each place that hashes lead to, or 0. Never over half full. */
  private table = new Int32Array(4096);
  /** The set of the place before, which the next often has too. */
  private last = 0;

  // The ways out of the place being looked at, and the ladder if one of them is up it.
  private left = 0;
  private atWay = new Int32Array(64);
  private atCost = new Float64Array(64);
  private readonly atLadder = new Map<number, number>();

  constructor(places: number) {
    this.set = new Uint16Array(places);
  }

  add(over: number, level: number, kind: number, cost: number, ladder = -1) {
    if (this.left === this.atWay.length) {
      this.atWay = grown(this.atWay, this.left * 2);
      this.atCost = grown(this.atCost, this.left * 2);
    }
    if (ladder >= 0) this.atLadder.set(this.left, ladder);
    this.atWay[this.left] = pack(over, level, kind);
    this.atCost[this.left] = cost;
    this.left++;
  }
  /** All those added since the last time are the ways out of a place. Gives back the number of their set. */
  seal(place: number): number {
    const set = this.isSame(this.last) ? this.last : this.find();
    this.give(place, set);
    this.last = set;
    this.left = 0;
    return set;
  }
  /** For a place whose ways are known to be those of a set without looking at them. */
  give(place: number, set: number) {
    this.set[place] = set;
  }

  private find() {
    const { left, atWay, atCost } = this;
    let h = left;
    for (let e = 0; e < left; e++) {
      h = Math.imul(h ^ atWay[e], 0x9e3779b1);
      h = Math.imul(h ^ (h >>> 15) ^ (atCost[e] * 4096), 0x85ebca6b);
    }
    h ^= h >>> 16;
    const mask = this.table.length - 1;
    let at = h & mask;
    for (; this.table[at]; at = (at + 1) & mask) {
      const set = this.table[at] - 1;
      if (this.hash[set] === h && this.isSame(set)) return set;
    }
    this.table[at] = this.count + 1;
    return this.keep(h);
  }
  private isSame(set: number) {
    const { first, way, cost, left, atWay, atCost } = this;
    const from = first[set];
    // Every ladder is somewhere else, so ways up one are never taken for the same as others.
    if (set >= this.count || first[set + 1] - from !== left || this.atLadder.size) return false;
    for (let e = 0; e < left; e++) {
      if (way[from + e] !== atWay[e] || cost[from + e] !== atCost[e]) return false;
    }
    return true;
  }
  private keep(hash: number) {
    if (this.count + 2 > this.first.length) {
      this.first = grown(this.first, this.first.length * 2);
      this.hash = grown(this.hash, this.hash.length * 2);
    }
    while (this.ways + this.left > this.way.length) {
      this.way = grown(this.way, this.way.length * 2);
      this.cost = grown(this.cost, this.cost.length * 2);
    }
    const set = this.count++;
    if (set === NARROW) this.set = new Int32Array(this.set);
    for (let e = 0; e < this.left; e++) {
      this.way[this.ways + e] = this.atWay[e];
      this.cost[this.ways + e] = this.atCost[e];
    }
    for (const [e, ladder] of this.atLadder) this.ladder.set(this.ways + e, ladder);
    this.atLadder.clear();
    this.ways += this.left;
    this.first[this.count] = this.ways;
    this.hash[set] = hash;
    if (this.count * 2 > this.table.length) this.spreadOut();
    return set;
  }
  private spreadOut() {
    this.table = new Int32Array(this.table.length * 2);
    const mask = this.table.length - 1;
    for (let set = 0; set < this.count; set++) {
      let at = this.hash[set] & mask;
      while (this.table[at]) at = (at + 1) & mask;
      this.table[at] = set + 1;
    }
  }

  /** All of them, in no more room than they take. */
  *done(): Generator<void, KeptWays> {
    const { set, ladder, ways } = this;
    const first = this.first.slice(0, this.count + 1);
    const way = this.way.slice(0, ways);
    yield;
    const cost = this.cost.slice(0, ways);
    yield;
    return { set, first, way, cost, ladder };
  }
}
