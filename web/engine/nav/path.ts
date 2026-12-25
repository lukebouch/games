// The quickest way between two places, as somebody would walk it.
import { drain, type Nav, type Spot } from './graph.ts';
import { Coarse } from './coarse.ts';
import { REGION_MIN_NODES } from './regions.ts';
import { scratch, Search, type Circle, type Goal, type Scratch, type Way } from './search.ts';
import { straight, straighten } from './straight.ts';

/** How many regions ahead someone in the open looks for one to walk straight to, and how far, in metres. */
const GLIDE_AHEAD = 5;
const GLIDE_FAR = 16;
/** A way this short, in metres, isn't worth finding through regions first. */
const NEARBY = 12;

/** The quickest way between two nodes, or null. Never leaps. */
export const path = (n: Nav, from: number, to: number): Way[] | null => {
  let space = scratches.get(n);
  if (!space) scratches.set(n, (space = scratch(n)));
  return drain(pathSteps(n, from, to, space));
};
const scratches = new WeakMap<Nav, Scratch>();

/**
 * Looks through at most `most` nodes, and gives up after that. With `keep`, a circle, ways that go outside it cost
 * more, so they keep in it where they can.
 */
export function* pathSteps(
  n: Nav,
  from: number,
  to: number,
  s = scratch(n),
  side = -1,
  most = Infinity,
  keep: Circle | null = null,
): Generator<void, Way[] | null> {
  if (from < 0 || to < 0) return null;
  if (from === to) return [];
  const search = new Search(n, s, side, most, keep);
  const ways: Way[] = [];
  const dx = n.x[from] - n.x[to];
  const dz = n.z[from] - n.z[to];
  const far = Math.sqrt(dx * dx + dz * dz) >= NEARBY || keep !== null;
  if (far && n.x.length >= REGION_MIN_NODES && most >= 500) {
    const coarse = yield* Coarse.of(search);
    const { regionOf } = coarse.regions;
    if (coarse.isShut(regionOf[to])) return null;
    if (regionOf[from] !== regionOf[to]) {
      const found = yield* new LongWay(search, coarse, from, to, ways).find();
      return found ? yield* straighten(n, from, ways, search.shut, search.snug) : null;
    }
  }
  if ((yield* search.run(from, exactly(n, to), ways)) < 0) return null;
  return yield* straighten(n, from, ways, search.shut, search.snug);
}
const exactly = (n: Nav, node: number): Goal => ({ node, x: n.x[node], z: n.z[node] });
const spot = (n: Nav, node: number): Spot => ({ x: n.x[node], y: n.y[node], z: n.z[node] });

/**
 * A long way across a large map: first the best route through its regions, then along it, straight over open dry ground
 * and by short searches through the rest.
 */
class LongWay {
  private readonly search: Search;
  private readonly coarse: Coarse;
  private readonly to: number;
  private readonly ways: Way[];
  private route: number[] = [];
  /** Where it has got to, and how far along the route that is. */
  private node: number;
  private along = 0;

  constructor(search: Search, coarse: Coarse, from: number, to: number, ways: Way[]) {
    this.search = search;
    this.coarse = coarse;
    this.node = from;
    this.to = to;
    this.ways = ways;
  }

  /** Adds the whole way to `ways`. False if there is none. */
  *find(): Generator<void, boolean> {
    const { search } = this;
    const { regionOf } = this.coarse.regions;
    const route = yield* this.coarse.route(regionOf[this.node], regionOf[this.to]);
    if (!route) return false;
    this.route = route;
    let paused = 0;
    while (this.node !== this.to) {
      // A long way is many short searches, none of them long enough to pause by itself.
      if (search.looked - paused >= 256) {
        paused = search.looked;
        yield;
      }
      if (this.glide() || (yield* this.pickThrough())) continue;
      // The rough way was worked out without what this match has built on it, so go round that with the whole field to
      // look in.
      if (!search.n.shut) return false;
      return (yield* search.run(this.node, exactly(search.n, this.to), this.ways)) >= 0;
    }
    return true;
  }

  /** The node the way passes at each step of the route: the most open of the region, or where it is all going. */
  private stop(along: number) {
    return along === this.route.length - 1 ? this.to : this.coarse.regions.rep[this.route[along]];
  }

  /**
   * Straight on over open dry ground to the furthest region ahead that can be, if any. Into the circle to keep in, and
   * about outside it, but never out of it.
   */
  private glide() {
    const { search, node } = this;
    const { n } = search;
    if (!search.isOpen(node)) return false;
    const here = spot(n, node);
    const inside = search.isKeptIn(node);
    for (let along = Math.min(this.along + GLIDE_AHEAD, this.route.length - 1); along > this.along; along--) {
      const next = this.stop(along);
      if (next === node || !search.isOpen(next) || (inside && !search.isKeptIn(next))) continue;
      const dx = n.x[next] - here.x;
      const dz = n.z[next] - here.z;
      if (dx * dx + dz * dz > GLIDE_FAR * GLIDE_FAR) continue;
      const there = spot(n, next);
      if (!straight(n, here, there, search.shut, search.snug, true)) continue;
      this.ways.push({ ...there, by: 'walk', low: false, ladder: null });
      this.node = next;
      this.along = along;
      return true;
    }
    return false;
  }

  /** Node by node into one of the next few regions of the route. False if there is no way there near it. */
  private *pickThrough(): Generator<void, boolean> {
    const { search, coarse, route } = this;
    const { rep, x, z } = coarse.regions;
    const last = route.length - 1;
    // Two on, or a few more if that is what it takes to come out in the open.
    let next = Math.min(this.along + 2, last);
    const cap = Math.min(this.along + 6, last);
    while (next < cap && !search.isOpen(rep[route[next]])) next++;
    let goal = exactly(search.n, this.to);
    if (next < last) {
      const region = route[next];
      const node = rep[region];
      goal = { ...goal, node, region, open: search.isOpen(node) };
      // Towards whatever is beyond it, so that nobody goes out of their way through its middle.
      if (next + 1 < last) goal = { ...goal, x: x[route[next + 1]], z: z[route[next + 1]] };
    }
    const landed = yield* search.run(this.node, goal, this.ways, coarse.corridor(route, this.along, next));
    if (landed < 0) return false;
    this.node = landed;
    this.along = next;
    return true;
  }
}
