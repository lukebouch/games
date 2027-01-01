// For tests: the ways about a map written out in full, and what robots ask of them worked out the plainest way there is.
// A nav keeps ways that are the same once (sets.ts) and takes shortcuts to find them. It has to say just the same as
// these, in the same order, as that settles which of two equally good ways a robot takes.
import assert from 'node:assert/strict';
import { HALF, LOW, TALL } from '../numbers.ts';
import { isLarge, type World } from '../world.ts';
import { grown } from './arrays.ts';
import { buildNav } from './build.ts';
import { outwardSteps } from './flood.ts';
import { columnAt, drain, inAnyBase, LEAP, MOVES, snugOf, WALK, type Nav } from './graph.ts';
import { Heap } from './heap.ts';
import { scratch, Search, type Way } from './search.ts';
import { Sets } from './sets.ts';
import { Ways } from './ways.ts';

const EPS = 1e-6;
const metre = (v: number, last: number) => Math.max(0, Math.min(last, Math.floor(v)));
/** The room for a body from one place to another with its feet that high: 0, 1 to crouch or 2 to stand. */
function plainRoom(w: World, ax: number, az: number, bx: number, bz: number, feet: number) {
  const { b, start, ids } = w.grid;
  const x0 = Math.min(ax, bx) - HALF + EPS;
  const x1 = Math.max(ax, bx) + HALF - EPS;
  const z0 = Math.min(az, bz) - HALF + EPS;
  const z1 = Math.max(az, bz) + HALF - EPS;
  const lastI = metre(x1 + w.w / 2, w.w - 1);
  const lastK = metre(z1 + w.d / 2, w.d - 1);
  let room = 2;
  for (let k = metre(z0 + w.d / 2, w.d - 1); k <= lastK; k++) {
    for (let i = metre(x0 + w.w / 2, w.w - 1); i <= lastI; i++) {
      const c = k * w.w + i;
      if (feet + EPS < w.terrain.h[c]) return 0;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        if (x0 >= b[o + 3] || x1 <= b[o] || z0 >= b[o + 5] || z1 <= b[o + 2] || feet + EPS >= b[o + 4]) continue;
        if (feet + LOW - EPS > b[o + 1]) return 0;
        if (feet + TALL - EPS > b[o + 1]) room = 1;
      }
    }
  }
  return room;
}

/** What of Ways this listens in on. */
type Finder = {
  readonly places: { x(node: number): number; z(node: number): number };
  readonly w: World;
  readonly atX: number;
  readonly atZ: number;
  add(c: number, to: number, kind: number, cost: number, low: boolean, ladder?: number): void;
  roomTo(node: number, feet: number): number;
};

/** The ways out of place i are first[i] to end[i] - 1. */
export class Plain {
  readonly nav: Nav;
  private count = 0;
  private first = new Int32Array(1024).fill(-1);
  private end = new Int32Array(1024);
  private to = new Int32Array(65536);
  private kind = new Uint8Array(65536);
  private low = new Uint8Array(65536);
  private cost = new Float64Array(65536);
  private readonly ladders = new Map<number, number>();
  /** Where the ways of the last place written down end. */
  private last = 0;

  /** Builds the nav of a world, writes down each way as it is found, and checks the room there was said to be for it. */
  constructor(w: World) {
    const write = this.write.bind(this);
    const close = this.close.bind(this);
    const finder = Ways.prototype as unknown as Finder;
    const { add, roomTo } = finder;
    const { seal, give } = Sets.prototype;
    const open: number[] = [];
    let sealing = false;
    let unlike = 0;
    finder.add = function (c, to, kind, cost, low, ladder = -1) {
      write(to, kind, cost, low, ladder);
      add.call(this, c, to, kind, cost, low, ladder);
    };
    finder.roomTo = function (node, feet) {
      const room = roomTo.call(this, node, feet);
      const { places, atX, atZ } = this;
      if (room !== plainRoom(this.w, atX, atZ, places.x(node), places.z(node), feet)) unlike++;
      return room;
    };
    Sets.prototype.seal = function (place) {
      close(place);
      sealing = true;
      const set = seal.call(this, place);
      sealing = false;
      return set;
    };
    Sets.prototype.give = function (place, set) {
      if (!sealing) open.push(place);
      give.call(this, place, set);
    };
    try {
      this.nav = buildNav(w);
    } finally {
      Object.assign(finder, { add, roomTo });
      Object.assign(Sets.prototype, { seal, give });
    }
    assert.equal(unlike, 0, 'times the room to somewhere was not what it is');
    for (const place of open) this.lookRound(place);
  }
  private write(to: number, kind: number, cost: number, low: boolean, ladder: number) {
    if (this.count === this.to.length) {
      const room = this.count * 2;
      this.to = grown(this.to, room);
      this.kind = grown(this.kind, room);
      this.low = grown(this.low, room);
      this.cost = grown(this.cost, room);
    }
    if (ladder >= 0) this.ladders.set(this.count, ladder);
    this.to[this.count] = to;
    this.kind[this.count] = kind;
    this.low[this.count] = low ? 1 : 0;
    this.cost[this.count++] = cost;
  }
  /** All those since the last were out of that place. */
  private close(place: number) {
    if (place >= this.first.length) {
      const had = this.first.length;
      const room = Math.max(place + 1, had * 2);
      this.first = grown(this.first, room).fill(-1, had);
      this.end = grown(this.end, room);
    }
    this.first[place] = this.last;
    this.end[place] = this.last = this.count;
  }
  /** The build never looks round these, as they are on open, level ground: there is a place to walk to on all sides. */
  private lookRound(place: number) {
    const { nav } = this;
    const { column, nx, cell } = nav;
    const c = nav.columnOf(place);
    for (let di = -1; di <= 1; di++) {
      for (let dk = -1; dk <= 1; dk++) {
        if (!di && !dk) continue;
        const next = c + dk * nx + di;
        const to = column[next];
        assert.ok(column[next + 1] === to + 1 && nav.y(to) === nav.y(place) && !nav.wet[to] && !nav.low[to]);
        this.write(to, WALK, di && dk ? cell * Math.SQRT2 : cell, false, -1);
      }
    }
    this.close(place);
  }

  /**
   * How many ways the nav, or another made from it, tells wrongly: where to, how, what it costs, or in what order. Looks
   * at one in `every` places.
   */
  wrongIn(nav: Nav, every = 1): number {
    const { ladders } = nav.world;
    let wrong = 0;
    for (let place = 0; place < nav.count; place += every) {
      const c = nav.columnOf(place);
      const plain = this.first[place];
      const way = nav.first(place);
      const many = nav.end(place) - way;
      if (plain < 0 || this.end[place] - plain !== many || place < nav.column[c] || place >= nav.column[c + 1]) {
        wrong++;
        continue;
      }
      for (let i = 0; i < many; i++) {
        const [e, p] = [way + i, plain + i];
        const up = this.ladders.get(p);
        if (
          nav.to(c, e) !== this.to[p] ||
          nav.kind(e) !== this.kind[p] ||
          nav.cost(e) !== this.cost[p] ||
          nav.ducks(e) !== (this.low[p] === 1) ||
          nav.ladder(e) !== (up === undefined ? null : ladders[up])
        )
          wrong++;
      }
    }
    return wrong;
  }

  /** The quickest way between two places of `nav`, looked for as Search does. */
  way(nav: Nav, from: number, end: number, side: number): Way[] | null {
    const snug = snugOf(nav);
    const bases = nav.world.bases.filter(b => side >= 0 && b.side !== side);
    const haste = isLarge(nav.world) ? 1.25 : 1;
    const left = (i: number) => haste * Math.sqrt((nav.x(i) - nav.x(end)) ** 2 + (nav.z(i) - nav.z(end)) ** 2);
    const far = new Map([[from, 0]]);
    const came = new Map<number, { from: number; way: number }>();
    const done = new Set<number>();
    const heap = new Heap(16);
    heap.push(from, left(from));
    while (heap.size) {
      const node = heap.pop();
      if (node === end) break;
      if (done.has(node)) continue;
      done.add(node);
      for (let way = this.first[node]; way < this.end[node]; way++) {
        const to = this.to[way];
        const kind = this.kind[way];
        if (kind === LEAP || done.has(to) || nav.shut?.[to]) continue;
        const cost = far.get(node)! + this.cost[way] + (kind === WALK ? 0.07 * snug[to] : 0);
        if (cost >= (far.get(to) ?? Infinity) || inAnyBase(bases, nav.x(to), nav.y(to), nav.z(to))) continue;
        far.set(to, cost);
        came.set(to, { from: node, way });
        heap.push(to, cost + left(to));
      }
    }
    if (!came.has(end)) return null;
    const out: Way[] = [];
    for (let node = end; node !== from; node = came.get(node)!.from) {
      const { way } = came.get(node)!;
      const ladder = this.ladders.get(way);
      out.push({
        ...nav.at(node),
        by: MOVES[this.kind[way]],
        low: this.low[way] === 1,
        ladder: ladder === undefined ? null : nav.world.ladders[ladder],
      });
    }
    return out.reverse();
  }

  /** The furthest out the way in to a ring's middle has to go from each place, as outwardSteps says. */
  outward(x: number, z: number): Float32Array {
    const { nav } = this;
    const own = Float64Array.from({ length: nav.count }, (_, i) => {
      const dx = nav.x(i) - x;
      const dz = nav.z(i) - z;
      return Math.sqrt(dx * dx + dz * dz);
    });
    const out = new Float32Array(nav.count).fill(Infinity);
    let begun = false;
    for (let r = 1; r <= 8 && !begun; r += 1.5) {
      for (let a = -r; a <= r; a += nav.cell) {
        for (let b = -r; b <= r; b += nav.cell) {
          const [first, end] = columnAt(nav, x + a, z + b);
          for (let node = first; node < end; node++) {
            if (nav.off[node] || own[node] > r) continue;
            out[node] = own[node];
            begun = true;
          }
        }
      }
    }
    // Everyone asks those they can get to, over and over, until nobody hears of anything better.
    for (let better = true, back = false; better; back = !back) {
      better = false;
      for (let i = 0; i < nav.count; i++) {
        const node = back ? nav.count - 1 - i : i;
        for (let way = this.first[node]; way < this.end[node]; way++) {
          const least = Math.fround(Math.max(out[this.to[way]], own[node]));
          if (least >= out[node] || this.kind[way] === LEAP) continue;
          out[node] = least;
          better = true;
        }
      }
    }
    return out;
  }
}

/**
 * Checks that robots find the same ways about `nav` as about the plain one it is of, on as many trips at most `far`
 * apart, and gives back how many of those there was a way for.
 */
export function checkTrips(plain: Plain, nav: Nav, trips: number, far = Infinity, seed = 3): number {
  let q = seed;
  const any = (count: number) => (q = (q * 16807) % 2147483647) % count;
  const space = scratch(nav);
  let found = 0;
  for (let i = 0; i < trips; i++) {
    const from = any(nav.count);
    let to = any(nav.count);
    // On a large field, somewhere nearer on the same line.
    if (far < Infinity) {
      const share = Math.min(1, far / Math.hypot(nav.x(to) - nav.x(from), nav.z(to) - nav.z(from)));
      const [first, end] = columnAt(
        nav,
        nav.x(from) + (nav.x(to) - nav.x(from)) * share,
        nav.z(from) + (nav.z(to) - nav.z(from)) * share,
      );
      if (first === end) continue;
      to = first + any(end - first);
    }
    if (from === to || nav.shut?.[from]) continue;
    const side = (i % 3) - 1;
    const way: Way[] = [];
    const goal = { node: to, x: nav.x(to), z: nav.z(to) };
    const end = drain(new Search(nav, space, side, Infinity, null).run(from, goal, way));
    assert.deepEqual(end < 0 ? null : way, plain.way(nav, from, to, side), `from ${from} to ${to}`);
    if (end >= 0) found++;
  }
  return found;
}

/** Checks what robots are told of a ring with its middle there. */
export function checkRing(plain: Plain, x: number, z: number) {
  const out = drain(outwardSteps(plain.nav, x, z));
  const wrong = plain.outward(x, z).reduce((n, v, i) => n + (v === out[i] ? 0 : 1), 0);
  assert.equal(wrong, 0, `places the way in to ${x}, ${z} is wrong from`);
}
