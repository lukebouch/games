// The ways out of every place, with sets of them that are the same kept once.
//
// A large field has nine million ways between a million places, but most places have the same ways out as thousands of
// others once each is said by how many columns over it goes. So only a few tens of thousands of sets are kept, and for
// each place which one it has. The ways of a set stay in the order they were found, as that settles ties in a search.
import { grown, NARROW, type Ids } from './arrays.ts';

/** What a way is, in one number: its kind in the bottom 3 bits, whether it is only by crouching in the next. */
export const KIND = 7;
export const DUCK = 8;
/** The rest says which place it goes to of all those in its column, from the lowest up. */
export const LEVEL = 4;

/** Those out of place i are first[set[i]] to first[set[i] + 1] - 1. */
export type KeptWays = {
  set: Ids;
  first: Int32Array;
  /** How many columns of the grid over each way goes, and what it is. */
  over: Int32Array;
  what: Int32Array;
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
  private over = new Int32Array(8192);
  private what = new Int32Array(8192);
  private cost = new Float64Array(8192);
  private readonly ladder = new Map<number, number>();
  private hash = new Int32Array(1024);
  /** One more than a set at each place that hashes lead to, or 0. Never over half full. */
  private table = new Int32Array(4096);
  /** The set of the place before, which the next often has too. */
  private last = 0;

  // The ways out of the place being looked at, and the ladder if one of them is up it.
  private left = 0;
  private atOver = new Int32Array(64);
  private atWhat = new Int32Array(64);
  private atCost = new Float64Array(64);
  private readonly atLadder = new Map<number, number>();

  constructor(places: number) {
    this.set = new Uint16Array(places);
  }

  add(over: number, level: number, kind: number, cost: number, ladder = -1) {
    if (this.left === this.atOver.length) {
      this.atOver = grown(this.atOver, this.left * 2);
      this.atWhat = grown(this.atWhat, this.left * 2);
      this.atCost = grown(this.atCost, this.left * 2);
    }
    if (ladder >= 0) this.atLadder.set(this.left, ladder);
    this.atOver[this.left] = over;
    this.atWhat[this.left] = (level << LEVEL) | kind;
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
    const { left, atOver, atWhat, atCost } = this;
    let h = left;
    for (let e = 0; e < left; e++) {
      h = Math.imul(h ^ (atOver[e] << 8) ^ atWhat[e], 0x9e3779b1);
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
    const { first, over, what, cost, left, atOver, atWhat, atCost } = this;
    const from = first[set];
    // Every ladder is somewhere else, so ways up one are never taken for the same as others.
    if (set >= this.count || first[set + 1] - from !== left || this.atLadder.size) return false;
    for (let e = 0; e < left; e++) {
      const way = from + e;
      if (over[way] !== atOver[e] || what[way] !== atWhat[e] || cost[way] !== atCost[e]) return false;
    }
    return true;
  }
  private keep(hash: number) {
    if (this.count + 2 > this.first.length) {
      this.first = grown(this.first, this.first.length * 2);
      this.hash = grown(this.hash, this.hash.length * 2);
    }
    while (this.ways + this.left > this.over.length) {
      this.over = grown(this.over, this.over.length * 2);
      this.what = grown(this.what, this.what.length * 2);
      this.cost = grown(this.cost, this.cost.length * 2);
    }
    const set = this.count++;
    if (set === NARROW) this.set = new Int32Array(this.set);
    for (let e = 0; e < this.left; e++) {
      this.over[this.ways + e] = this.atOver[e];
      this.what[this.ways + e] = this.atWhat[e];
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
    const over = this.over.slice(0, ways);
    const what = this.what.slice(0, ways);
    yield;
    const cost = this.cost.slice(0, ways);
    yield;
    return { set, first, over, what, cost, ladder };
  }
}
