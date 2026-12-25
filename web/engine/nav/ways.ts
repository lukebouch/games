// The second half of making a nav (build.ts): every way on foot, by jump, drop, ladder and elevator from each standing
// place to those round it.
import { fits } from '../body.ts';
import { JUMP_UP, HALF, LIFT as LIFT_SPEED, LOW, RUN, STEP_UP, TALL } from '../numbers.ts';
import { liftAt, overlaps, type Ladder, type Lift, type World } from '../world.ts';
import { DROP, E, foot, grown, HOP, LADDER, LEAP, LIFT, WADING, WALK, WALKABLE } from './graph.ts';
import type { Grid, Places } from './places.ts';

const EPS = 1e-6;
const clampIndex = (v: number, last: number) => (v < 0 ? 0 : v > last ? last : v);

/** How much room there is for a body somewhere. */
type Room = 0 | 1 | 2;
const BLOCKED = 0;
const CROUCHED = 1;
const STANDING = 2;

/** Not found out yet. */
const UNKNOWN = -1;
/** How far off a running jump may land. */
const LEAP_FAR = 3.5;
/** How far from a ladder's middle someone can turn to it. */
const LADDER_NEAR = 0.8;
/** How far from the rungs the place to step off them at the top may be. */
const LANDING_NEAR = 1.6;

/** What going between two stops costs, as the distance a runner covers in the time, and a little for the wait. */
const liftCost = (a: number, b: number) => (Math.abs(b - a) / LIFT_SPEED) * RUN + 2;

/**
 * Ways, found a row of the grid at a time. Fields that start with `at` are about the place whose ways are being looked
 * for: it is asked about from so many places that they are kept rather than passed.
 */
export class Ways {
  count = 0;
  // Millions of links on a large field, so they are written straight into the buffers they are kept in: copying them
  // out of arrays would exhaust the server's heap.
  to: Int32Array;
  kind: Uint8Array;
  cost: Float64Array;
  via: Int32Array;
  duck: Uint8Array;
  readonly first: Int32Array;
  readonly wet: Uint8Array;
  readonly snug: Uint8Array;

  private readonly w: World;
  private readonly grid: Grid;
  private readonly places: Places;
  /** The ladders near enough to climb from each column, and the node at the top of each. */
  private readonly laddersAt = new Map<number, number[]>();
  private readonly ladderTops: number[] = [];
  /** Which metres of ground are level with all those round them, with no boxes on any. */
  private level: Uint8Array | null = null;

  private at = 0;
  private atI = 0;
  private atK = 0;
  private atX = 0;
  private atY = 0;
  private atZ = 0;
  private atLow = false;
  private atLift: Lift | null = null;
  /** Whether there is headroom to step up, and to jump, once that has been found out. */
  private atStepsUp = UNKNOWN;
  private atJumps = UNKNOWN;
  /** How many of the eight neighbours can be walked to without a step. */
  private atLevelWays = 0;

  constructor(w: World, grid: Grid, places: Places) {
    this.w = w;
    this.grid = grid;
    this.places = places;
    const nodes = places.count;
    const capacity = Math.max(16, Math.ceil(nodes * 9));
    this.to = new Int32Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.cost = new Float64Array(capacity);
    this.via = new Int32Array(capacity);
    this.duck = new Uint8Array(capacity);
    this.first = new Int32Array(nodes + 1);
    this.wet = new Uint8Array(nodes);
    this.snug = new Uint8Array(nodes);
  }

  private add(to: number, kind: number, cost: number, crouched: boolean, via = -1) {
    if (this.count === this.to.length) this.grow();
    const e = this.count++;
    this.to[e] = to;
    this.kind[e] = kind;
    this.cost[e] = cost;
    this.via[e] = via;
    this.duck[e] = crouched ? 1 : 0;
  }
  /** Ladders and jumps can give a node more than eight neighbours. */
  private grow() {
    const capacity = this.to.length + Math.ceil(this.to.length / 4);
    this.to = grown(this.to, capacity);
    this.kind = grown(this.kind, capacity);
    this.cost = grown(this.cost, capacity);
    this.via = grown(this.via, capacity);
    this.duck = grown(this.duck, capacity);
  }

  // ---- What there is on the map, looked over before any ways are

  *findLadders(): Generator<void, void> {
    const { nx, nz, ox, oz, cell } = this.grid;
    for (const [l, ladder] of this.w.ladders.entries()) {
      yield;
      this.ladderTops.push(this.topOf(ladder));
      const mx = (ladder.x0 + ladder.x1) / 2;
      const mz = (ladder.z0 + ladder.z1) / 2;
      const i0 = Math.max(0, Math.floor((mx - LADDER_NEAR - ox) / cell) - 1);
      const i1 = Math.min(nx - 1, Math.ceil((mx + LADDER_NEAR - ox) / cell) + 1);
      const k0 = Math.max(0, Math.floor((mz - LADDER_NEAR - oz) / cell) - 1);
      const k1 = Math.min(nz - 1, Math.ceil((mz + LADDER_NEAR - oz) / cell) + 1);
      for (let k = k0; k <= k1; k++) {
        if (Math.abs(oz + k * cell - mz) > LADDER_NEAR) continue;
        for (let i = i0; i <= i1; i++) {
          if (Math.abs(ox + i * cell - mx) > LADDER_NEAR) continue;
          const c = k * nx + i;
          const near = this.laddersAt.get(c);
          if (near) near.push(l);
          else this.laddersAt.set(c, [l]);
        }
      }
    }
  }
  /** The node straight over the top of a ladder's rungs, or -1. */
  private topOf(l: Ladder): number {
    const { nx, nz, ox, oz, cell } = this.grid;
    const { x, y, z, low, column } = this.places;
    const [fx, fz] = foot(l);
    const ci = Math.round((fx - ox) / cell);
    const ck = Math.round((fz - oz) / cell);
    const reach = Math.ceil(LANDING_NEAR / cell) + 1;
    let best = -1;
    let nearest = LANDING_NEAR;
    for (let k = Math.max(0, ck - reach); k <= Math.min(nz - 1, ck + reach); k++) {
      for (let i = Math.max(0, ci - reach); i <= Math.min(nx - 1, ci + reach); i++) {
        for (let node = column[k * nx + i]; node < column[k * nx + i + 1]; node++) {
          if (low[node] || Math.abs(y[node] - l.y1) > STEP_UP) continue;
          const along = -((x[node] - fx) * l.nx + (z[node] - fz) * l.nz);
          const across = l.nx ? Math.abs(z[node] - fz) : Math.abs(x[node] - fx);
          if (along < 0.3 || across > 0.5 || along + across >= nearest) continue;
          if (this.blockedOver(l, fx, fz, node)) continue;
          nearest = along + across;
          best = node;
        }
      }
    }
    return best;
  }
  private blockedOver(l: Ladder, fx: number, fz: number, node: number) {
    const x = this.places.x[node];
    const z = this.places.z[node];
    return overlaps(
      this.w,
      Math.min(x, fx) - HALF,
      Math.max(this.places.y[node], l.y1),
      Math.min(z, fz) - HALF,
      Math.max(x, fx) + HALF,
      l.y1 + TALL - 0.6,
      Math.max(z, fz) + HALF,
    );
  }

  /** Finds the places where people wade. */
  *findWater(): Generator<void, void> {
    const { nx, nz, ox, oz, cell } = this.grid;
    const { column, y } = this.places;
    const { water, terrain, w: W, d: D } = this.w;
    const inWater = new Uint8Array(this.places.count);
    for (const [q, pool] of water.entries()) {
      if ((q & 31) === 31) yield;
      const i0 = Math.max(0, Math.floor((pool.x0 - ox) / cell) - 1);
      const i1 = Math.min(nx - 1, Math.ceil((pool.x1 - ox) / cell) + 1);
      const k0 = Math.max(0, Math.floor((pool.z0 - oz) / cell) - 1);
      const k1 = Math.min(nz - 1, Math.ceil((pool.z1 - oz) / cell) + 1);
      for (let k = k0; k <= k1; k++) {
        // The sea has as many rows as the field.
        if ((k & 31) === 31) yield;
        const z = oz + k * cell;
        if (z < pool.z0 || z >= pool.z1) continue;
        const row = Math.floor(z + D / 2) * W;
        for (let i = i0; i <= i1; i++) {
          const x = ox + i * cell;
          if (x < pool.x0 || x >= pool.x1) continue;
          if (terrain.h[row + Math.floor(x + W / 2)] >= pool.y) continue;
          for (let node = column[k * nx + i]; node < column[k * nx + i + 1]; node++) {
            if (inWater[node] || y[node] >= pool.y || y[node] <= pool.y - 1.5) continue;
            inWater[node] = 1;
            if (pool.y - y[node] > 0.1) this.wet[node] = 1;
          }
        }
      }
    }
  }

  *findLevelGround(): Generator<void, void> {
    if (this.grid.cell > 0.5 || this.w.lifts?.length) return;
    const { w: W, d: D } = this.w;
    this.level = new Uint8Array(W * D);
    for (let k = 1; k < D - 1; k++) {
      if ((k & 31) === 31) yield;
      for (let i = 1; i < W - 1; i++) this.level[k * W + i] = this.isLevel(k * W + i) ? 1 : 0;
    }
  }
  private isLevel(c: number) {
    const { grid, terrain, w: W } = this.w;
    for (let row = c - W; row <= c + W; row += W) {
      for (let near = row - 1; near <= row + 1; near++) {
        if (grid.start[near] < grid.start[near + 1] || terrain.h[near] !== terrain.h[c]) return false;
      }
    }
    return true;
  }

  // ---- The ways

  findRow(k: number) {
    const { nx, nz, ox, oz, cell } = this.grid;
    const { x, y, z, low, column } = this.places;
    const inner = k > 0 && k < nz - 1;
    for (let i = 0; i < nx; i++) {
      const c = k * nx + i;
      const from = column[c];
      const end = column[c + 1];
      if (from === end) continue;
      const near = this.laddersAt.get(c);
      this.atI = i;
      this.atK = k;
      const level = inner && i > 0 && i < nx - 1 && this.levelAt(ox + i * cell, oz + k * cell);
      for (let node = from; node < end; node++) {
        this.first[node] = this.count;
        this.at = node;
        this.atX = x[node];
        this.atY = y[node];
        this.atZ = z[node];
        this.atLow = low[node] === 1;
        if (level) this.walkAllRound();
        else this.lookAllRound();
        if (near && !this.atLow) this.climb(near);
      }
    }
  }
  private levelAt(x: number, z: number) {
    const c = Math.floor(z + this.w.d / 2) * this.w.w + Math.floor(x + this.w.w / 2);
    return !!this.level && this.level[c] === 1;
  }

  /** The most common case by far: level ground with nothing on it. There is one node to a column, all in reach. */
  private walkAllRound() {
    const { nx, cell } = this.grid;
    const { column } = this.places;
    for (let di = -1; di <= 1; di++) {
      for (let dk = -1; dk <= 1; dk++) {
        if (!di && !dk) continue;
        const node = column[(this.atK + dk) * nx + this.atI + di];
        const far = di && dk ? cell * Math.SQRT2 : cell;
        this.add(node, WALK, this.wet[node] ? far * WADING : far, false);
      }
    }
  }

  private lookAllRound() {
    const { nx, nz } = this.grid;
    this.atLift = this.w.lifts ? liftAt(this.w, this.atX, this.atY, this.atZ) : null;
    this.atStepsUp = UNKNOWN;
    this.atJumps = this.atLow || this.atLift ? 0 : UNKNOWN;
    this.atLevelWays = 0;
    for (let di = -1; di <= 1; di++) {
      if (this.atI + di < 0 || this.atI + di >= nx) continue;
      for (let dk = -1; dk <= 1; dk++) {
        if ((!di && !dk) || this.atK + dk < 0 || this.atK + dk >= nz) continue;
        const straight = !di || !dk;
        const walked = this.toColumn(di, dk);
        // Off an edge at a run. Only counted when looking for places nobody can get back from.
        if (straight && !walked && this.canJump()) this.leap(di, dk);
      }
    }
    this.snug[this.at] = this.atLevelWays >= 8 ? 0 : 8 - this.atLevelWays;
    if (this.atLift) this.ride(this.atLift);
  }

  /** Every way to the places in the next column over. Says whether any can be walked to. */
  private toColumn(di: number, dk: number) {
    const { column, y } = this.places;
    const c = (this.atK + dk) * this.grid.nx + this.atI + di;
    const diagonal = !!(di && dk);
    let walked = false;
    let dropped = false;
    // From the highest down, as nobody drops past a floor.
    for (let node = column[c + 1] - 1; node >= column[c]; node--) {
      const rise = y[node] - this.atY;
      const step = Math.abs(rise) <= WALKABLE;
      if (rise > JUMP_UP) continue;
      // Nobody falls in an elevator, or drops into one: it holds them at its stops.
      if (!step && this.inElevator(node)) continue;
      if (step && this.walk(node, di, dk)) walked = true;
      else if (diagonal) continue;
      else if (!step && rise < 0 && !dropped && this.drop(node)) dropped = true;
      else if (Math.abs(rise) <= JUMP_UP) this.hop(node);
    }
    return walked;
  }
  private inElevator(node: number) {
    if (!this.w.lifts) return false;
    const { x, y, z } = this.places;
    return !!this.atLift || !!liftAt(this.w, x[node], y[node], z[node]);
  }

  private walk(node: number, di: number, dk: number) {
    const { y, low } = this.places;
    const diagonal = !!(di && dk);
    const room = this.roomToWalk(node, diagonal);
    if (room === BLOCKED || (diagonal && this.hollow(di, dk, y[node]))) return false;
    const crouched = room === CROUCHED || this.atLow || low[node] === 1;
    const far = diagonal ? this.grid.cell * Math.SQRT2 : this.grid.cell;
    // Wading is slow and in the open, so worth going round.
    this.add(node, WALK, far * (crouched ? 2 : 1) * (this.wet[node] ? WADING : 1), crouched);
    if (Math.abs(y[node] - this.atY) < 0.3) this.atLevelWays++;
    return true;
  }
  private roomToWalk(node: number, diagonal: boolean): Room {
    const level = this.roomTo(node, Math.max(this.atY, this.places.y[node]));
    if (level === STANDING || diagonal) return level;
    // Up a step first, if that lets them stand.
    if (this.atStepsUp === UNKNOWN) this.atStepsUp = this.headroomHere(this.atY + STEP_UP);
    const stepped = this.atStepsUp ? this.roomOver(node, this.atY + STEP_UP) : BLOCKED;
    return level > stepped ? level : stepped;
  }
  private drop(node: number) {
    const room = this.roomOver(node, this.atY);
    if (room === BLOCKED) return false;
    const { y, low } = this.places;
    const crouched = room === CROUCHED || this.atLow || low[node] === 1;
    this.add(node, DROP, this.grid.cell + Math.min(3, -(y[node] - this.atY) * 0.3), crouched);
    return true;
  }
  private hop(node: number) {
    const room = this.canJump() ? this.roomOver(node, this.atY + JUMP_UP) : BLOCKED;
    if (room === BLOCKED) return;
    const crouched = room === CROUCHED || this.places.low[node] === 1;
    this.add(node, HOP, this.grid.cell + (room === CROUCHED ? 2 : 1.7), crouched);
  }
  /** Over a gap at a run, to the first thing there is to land on at each distance. */
  private leap(di: number, dk: number) {
    const { nx, nz, ox, oz, cell } = this.grid;
    const { column, y } = this.places;
    const feet = this.atY + JUMP_UP;
    // Each stretch is looked at once, unless the columns are too far apart for the body to fill them.
    const eachStretch = cell <= 2 * HALF;
    let fromX = this.atX;
    let fromZ = this.atZ;
    for (let m = 2; m * cell <= LEAP_FAR; m++) {
      const i = this.atI + di * m;
      const k = this.atK + dk * m;
      if (i < 0 || k < 0 || i >= nx || k >= nz) return;
      const x = ox + i * cell;
      const z = oz + k * cell;
      if (!this.clear(fromX, fromZ, x, z, feet, feet + LOW)) return;
      if (eachStretch) {
        fromX = x;
        fromZ = z;
      }
      const c = k * nx + i;
      for (let node = column[c + 1] - 1; node >= column[c]; node--) {
        if (y[node] > feet || !this.headroom(node, Math.max(this.atY, y[node]) + LOW)) continue;
        this.add(node, LEAP, m * cell * 3 + 2, true);
        break;
      }
    }
  }
  /** Up or down an elevator to its other stops, from right where they stand. */
  private ride(lift: Lift) {
    const { column, y, low } = this.places;
    const c = this.atK * this.grid.nx + this.atI;
    for (let node = column[c]; node < column[c + 1]; node++) {
      if (y[node] !== this.atY && lift.stops.includes(y[node]))
        this.add(node, LIFT, liftCost(this.atY, y[node]), this.atLow || low[node] === 1);
    }
  }
  private climb(near: readonly number[]) {
    const { w, atX: x, atY: y, atZ: z } = this;
    for (const l of near) {
      const ladder = w.ladders[l];
      const top = this.ladderTops[l];
      if (top < 0 || y > ladder.y1 - STEP_UP || y < ladder.y0 - 0.6) continue;
      const [fx, fz] = foot(ladder);
      if (this.clear(x, z, fx, fz, y + 0.02, y + LOW) && fits(w, fx, y + 0.02, fz, ladder.y1 - y + LOW))
        this.add(top, LADDER, (ladder.y1 - y) * 2, false, l);
    }
  }

  // ---- Whether there is room

  /**
   * Whether a step up or down across a corner can fall down a hole to either side of it, so that it has to be gone
   * round square.
   */
  private hollow(di: number, dk: number, y: number): boolean {
    const y0 = Math.min(this.atY, y);
    const y1 = Math.max(this.atY, y);
    if (y1 - y0 <= E) return false;
    const c = this.atK * this.grid.nx + this.atI;
    return !(this.held(c + di, y0, y1) && this.held(c + dk * this.grid.nx, y0, y1));
  }
  /** Whether there is something to stand on in that column between two heights. */
  private held(c: number, y0: number, y1: number): boolean {
    const { column, y } = this.places;
    for (let node = column[c]; node < column[c + 1]; node++) {
      if (y[node] > y0 - E && y[node] < y1 + E) return true;
    }
    return false;
  }
  private canJump() {
    if (this.atJumps === UNKNOWN) this.atJumps = this.headroomHere(this.atY + JUMP_UP);
    return this.atJumps === 1;
  }
  /** Whether a body crouched with its feet that high fits where it is. */
  private headroomHere(feet: number) {
    return this.clear(this.atX, this.atZ, this.atX, this.atZ, feet, feet + LOW) ? 1 : 0;
  }
  /** Whether nothing is over a node up to a height. It is known to have room for whoever stands or crouches on it. */
  private headroom(node: number, top: number) {
    const { x, y, z, low } = this.places;
    return top <= y[node] + (low[node] ? LOW : TALL) || this.clear(x[node], z[node], x[node], z[node], y[node], top);
  }
  /** The room to go across to over a node with feet at a height, and come down onto it. */
  private roomOver(node: number, feet: number): Room {
    const room = this.roomTo(node, feet);
    if (room === STANDING && this.headroom(node, feet + TALL)) return STANDING;
    return room !== BLOCKED && this.headroom(node, feet + LOW) ? CROUCHED : BLOCKED;
  }
  /** The room along the straight line from here to a node, with feet at a height. */
  private roomTo(node: number, feet: number): Room {
    const { w: W, d: D, terrain, grid } = this.w;
    const { start, ids, b } = grid;
    const x = this.places.x[node];
    const z = this.places.z[node];
    const x0 = Math.min(this.atX, x) - HALF + EPS;
    const x1 = Math.max(this.atX, x) + HALF - EPS;
    const z0 = Math.min(this.atZ, z) - HALF + EPS;
    const z1 = Math.max(this.atZ, z) + HALF - EPS;
    const i0 = clampIndex(Math.floor(x0 + W / 2), W - 1);
    const i1 = clampIndex(Math.floor(x1 + W / 2), W - 1);
    const k0 = clampIndex(Math.floor(z0 + D / 2), D - 1);
    const k1 = clampIndex(Math.floor(z1 + D / 2), D - 1);
    let room: Room = STANDING;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * W + i;
        if (feet + EPS < terrain.h[c]) return BLOCKED;
        for (let j = start[c], end = start[c + 1]; j < end; j++) {
          const o = ids[j] * 6;
          if (x0 < b[o + 3] && x1 > b[o] && feet + EPS < b[o + 4] && z0 < b[o + 5] && z1 > b[o + 2]) {
            if (feet + LOW - EPS > b[o + 1]) return BLOCKED;
            if (feet + TALL - EPS > b[o + 1]) room = CROUCHED;
          }
        }
      }
    }
    return room;
  }
  /** Whether nothing is in the way of a body anywhere along a straight line, between two heights. */
  private clear(ax: number, az: number, bx: number, bz: number, y0: number, y1: number): boolean {
    const { w: W, d: D, terrain, grid } = this.w;
    const { start, ids, b } = grid;
    const x0 = Math.min(ax, bx) - HALF + EPS;
    const x1 = Math.max(ax, bx) + HALF - EPS;
    const z0 = Math.min(az, bz) - HALF + EPS;
    const z1 = Math.max(az, bz) + HALF - EPS;
    const i0 = clampIndex(Math.floor(x0 + W / 2), W - 1);
    const i1 = clampIndex(Math.floor(x1 + W / 2), W - 1);
    const k0 = clampIndex(Math.floor(z0 + D / 2), D - 1);
    const k1 = clampIndex(Math.floor(z1 + D / 2), D - 1);
    const feet = y0 + EPS;
    const head = y1 - EPS;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * W + i;
        if (feet < terrain.h[c]) return false;
        for (let j = start[c], end = start[c + 1]; j < end; j++) {
          const o = ids[j] * 6;
          if (x0 < b[o + 3] && x1 > b[o] && feet < b[o + 4] && head > b[o + 1] && z0 < b[o + 5] && z1 > b[o + 2])
            return false;
        }
      }
    }
    return true;
  }
}
