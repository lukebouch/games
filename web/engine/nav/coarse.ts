// The quickest way through a map's regions (regions.ts), for a search through its nodes to keep near.
import { regionSteps, type Regions } from './regions.ts';
import { coarseScratch, nextGen, OUTSIDE, type CoarseScratch, type Corridor, type Search } from './search.ts';

export class Coarse {
  readonly regions: Regions;
  private readonly search: Search;
  private readonly scratch: CoarseScratch;
  /** The bases it can't go through, a bit for each side. */
  private readonly shutMask: number;

  static *of(search: Search): Generator<void, Coarse> {
    return new Coarse(search, yield* regionSteps(search.n));
  }
  private constructor(search: Search, regions: Regions) {
    this.search = search;
    this.regions = regions;
    this.shutMask = search.shut.reduce((mask, base) => mask | (1 << base.side), 0);
    const { scratch } = search;
    if (scratch.coarse?.corridor.length !== regions.count) scratch.coarse = coarseScratch(regions.count);
    this.scratch = scratch.coarse;
  }

  isShut(region: number) {
    return (this.regions.baseMask[region] & this.shutMask) !== 0;
  }

  /** The regions to go through, from the first to the last, or null if there is no way. */
  *route(start: number, goal: number): Generator<void, number[] | null> {
    const { x, z, first, to, cost } = this.regions;
    const { search, scratch: s } = this;
    const { g, came, done, stamp, heap } = s;
    const gen = (s.gen = nextGen(s.gen, 1, stamp));
    const left = (region: number) => {
      const dx = x[region] - x[goal];
      const dz = z[region] - z[goal];
      return Math.sqrt(dx * dx + dz * dz);
    };
    heap.size = 0;
    stamp[start] = gen;
    g[start] = 0;
    came[start] = -1;
    done[start] = 0;
    heap.push(start, left(start));
    for (let looked = 1; heap.size > 0; looked++) {
      if ((looked & 511) === 0) yield;
      const region = heap.pop();
      if (region === goal) return this.trace(goal);
      if (done[region]) continue;
      done[region] = 1;
      for (let e = first[region], end = first[region + 1]; e < end; e++) {
        const next = to[e];
        const found = stamp[next] === gen;
        if (this.isShut(next) || (found && done[next])) continue;
        const dearer = search.keep !== null && search.isOutside(x[next], z[next]);
        const far = g[region] + (dearer ? cost[e] * (1 + OUTSIDE) : cost[e]);
        if (found && far >= g[next]) continue;
        stamp[next] = gen;
        done[next] = 0;
        g[next] = far;
        came[next] = region;
        heap.push(next, far + left(next));
      }
    }
    return null;
  }
  private trace(goal: number) {
    const route: number[] = [];
    for (let region = goal; region !== -1; region = this.scratch.came[region]) route.push(region);
    return route.reverse();
  }

  /** Part of a route, and all the regions next to it. */
  corridor(route: number[], from: number, to: number): Corridor {
    const s = this.scratch;
    const { first, to: next, regionOf } = this.regions;
    const gen = (s.corridorGen = nextGen(s.corridorGen, 1, s.corridor));
    for (let i = from; i <= to; i++) {
      const region = route[i];
      s.corridor[region] = gen;
      for (let e = first[region], end = first[region + 1]; e < end; e++) {
        if (!this.isShut(next[e])) s.corridor[next[e]] = gen;
      }
    }
    return { regionOf, stamp: s.corridor, gen };
  }
}
