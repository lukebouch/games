import {
  BARREL,
  BOX,
  DIG,
  FLOOR,
  HALF,
  LOB_CHARGE,
  RIM,
  SHOT_BOUNCES,
  SHOT_RADIUS,
  SHOT_SPEED,
  SLOW_DOWN,
  SPEED_UP,
  type Body,
  type BombView,
  type Control,
  type Flight,
  type Vec,
} from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { clamp } from '../../kit/math.ts';

const GHOST_SPEED = 6;
const HAIR = 1e-9; // tanks stop this far short of a wall, so rounding never puts them in it

/** The directions held. */
type Held = Pick<Control, 'dx' | 'dy'>;

/**
 * The squares of a map of one size, and how things move and spread over them. A square is known by its place in the
 * list of them, row by row. What is on each square is not kept here: `map` is passed in.
 */
export class Grid {
  readonly W: number;
  readonly H: number;

  constructor(W: number, H: number) {
    this.W = W;
    this.H = H;
  }

  cellOf(x: number, y: number) {
    return Math.floor(y) * this.W + Math.floor(x);
  }

  center(c: number): Vec {
    return { x: (c % this.W) + 0.5, y: Math.floor(c / this.W) + 0.5 };
  }

  neighbors(c: number): number[] {
    const { W, H } = this;
    const x = c % W;
    const y = Math.floor(c / W);
    const out: number[] = [];
    if (x > 0) out.push(c - 1);
    if (x < W - 1) out.push(c + 1);
    if (y > 0) out.push(c - W);
    if (y < H - 1) out.push(c + W);
    return out;
  }

  /** Whether something at `p`, reaching `half` a side, is on a square. */
  overlaps(p: Vec, c: number, half = HALF) {
    const q = this.center(c);
    return Math.abs(p.x - q.x) < 0.5 + half - 1e-6 && Math.abs(p.y - q.y) < 0.5 + half - 1e-6;
  }

  /** Distances from a cell, stepping only through cells `open` allows. */
  flood(start: number, open: (c: number) => boolean, limit = Infinity): Map<number, number> {
    const dist = new Map([[start, 0]]);
    for (const c of dist.keys()) {
      const d = dist.get(c)!;
      if (d >= limit) continue;
      for (const n of this.neighbors(c)) {
        if (!dist.has(n) && open(n)) dist.set(n, d + 1);
      }
    }
    return dist;
  }

  /** Blasts pour through open floor for `range` steps and break the boxes they touch. */
  blast(map: number[], cell: number, range: number) {
    const reach = this.flood(cell, c => map[c] === FLOOR, range);
    const boxes = new Set<number>();
    for (const [c, d] of reach) {
      if (d >= DIG) continue;
      for (const n of this.neighbors(c)) {
        if (map[n] === BOX) boxes.add(n);
      }
    }
    return { cells: [...reach.keys()], boxes: [...boxes] };
  }

  private isWall(map: number[], x: number, y: number) {
    return x < 0 || y < 0 || x >= this.W || y >= this.H || map[this.cellOf(x, y)] !== FLOOR;
  }

  // ---- tanks ----
  /** Drives the tank of player `id` for a tick. Bombs are walls, but for those it is still on top of. */
  moveTank(b: Body, held: Held, id: number, map: number[], bombs: BombView[], topSpeed: number) {
    let { dx, dy } = held;
    if (dx || dy) {
      speedUp(b, Math.atan2(dy, dx));
    } else {
      // With nothing held it rolls on the way it faces for a moment.
      b.go = Math.max(0, b.go - TICK / SLOW_DOWN);
      if (!b.go) return;
      dx = Math.round(Math.cos(b.angle));
      dy = Math.round(Math.sin(b.angle));
    }
    const solid = (x: number, y: number) => {
      if (this.isWall(map, x, y)) return true;
      const c = this.cellOf(x, y);
      return bombs.some(m => m.cell === c && !m.pass.includes(id));
    };
    const blocked = (x: number, y: number) =>
      solid(x - HALF, y - HALF) || solid(x + HALF, y - HALF) || solid(x - HALF, y + HALF) || solid(x + HALF, y + HALF);

    const speed = topSpeed * b.go;
    let step = (speed * TICK) / Math.hypot(dx, dy);
    // Sliding along a wall goes at full speed, not the share of it a free diagonal gets.
    if (dx && dy && blocked(b.x + dx * step, b.y) !== blocked(b.x, b.y + dy * step)) step = speed * TICK;

    // Driving into a corner eases the tank toward the lane, so gaps are easy to enter. Otherwise a blocked move goes as
    // far as it can.
    if (dx) {
      const nx = b.x + dx * step;
      if (!blocked(nx, b.y)) b.x = nx;
      else if (!dy && !solid(b.x + dx, b.y) && !blocked(b.x, towardLane(b.y, step))) b.y = towardLane(b.y, step);
      else if (!blocked(upToWall(b.x, nx), b.y)) b.x = upToWall(b.x, nx);
    }
    if (dy) {
      const ny = b.y + dy * step;
      if (!blocked(b.x, ny)) b.y = ny;
      else if (!dx && !solid(b.x, b.y + dy) && !blocked(towardLane(b.x, step), b.y)) b.x = towardLane(b.x, step);
      else if (!blocked(b.x, upToWall(b.y, ny))) b.y = upToWall(b.y, ny);
    }
  }

  // ---- shots ----
  /** Moves a shot, bouncing it off walls. Returns how many it hit; below 0 bounces left it is spent. */
  moveShot(s: Flight, dt: number, map: number[]): number {
    // One axis at a time, so a shot can't slip diagonally between two walls. One that reaches a wall
    // turns at its face and comes back the rest of the way.
    let hits = 0;
    const nx = s.x + s.vx * dt;
    const ex = Math.sign(s.vx) * SHOT_RADIUS;
    if (this.isWall(map, nx + ex, s.y)) {
      s.x = 2 * (Math.floor(nx + ex) + (ex < 0 ? 1 : 0) - ex) - nx;
      s.vx = -s.vx;
      hits++;
    } else {
      s.x = nx;
    }
    const ny = s.y + s.vy * dt;
    const ey = Math.sign(s.vy) * SHOT_RADIUS;
    if (this.isWall(map, s.x, ny + ey)) {
      s.y = 2 * (Math.floor(ny + ey) + (ey < 0 ? 1 : 0) - ey) - ny;
      s.vy = -s.vy;
      hits++;
    } else {
      s.y = ny;
    }
    s.bounces -= hits;
    return hits;
  }

  /**
   * A new shot at the end of the barrel. It flies there from the middle of the tank, so a barrel poking into a wall
   * can't shoot through it.
   */
  fire(p: Vec, aim: number, map: number[]): Flight {
    const s = { x: p.x, y: p.y, vx: Math.cos(aim) * SHOT_SPEED, vy: Math.sin(aim) * SHOT_SPEED, bounces: SHOT_BOUNCES };
    for (let left = BARREL / SHOT_SPEED; left > 1e-9; left -= TICK) this.moveShot(s, Math.min(left, TICK), map);
    return s;
  }

  // ---- ghosts ----
  /** Rides a ghost along the rim for a tick. */
  moveGhost(b: Body, { dx, dy }: Held) {
    const step = GHOST_SPEED * TICK;
    const left = -RIM;
    const right = this.W + RIM;
    const top = -RIM;
    const bottom = this.H + RIM;
    const onSide = b.x === left || b.x === right;
    const onTopOrBottom = b.y === top || b.y === bottom;
    const nx = onTopOrBottom ? clamp(b.x + dx * step, left, right) : b.x;
    if (nx !== b.x) b.x = nx;
    else if (onSide) b.y = clamp(b.y + dy * step, top, bottom);
    const aim = this.inward(b);
    b.angle = Math.atan2(aim.y, aim.x);
  }

  /** The way a ghost on the rim faces: straight at the map. */
  inward(p: Vec): Vec {
    if (p.x <= -RIM) return { x: 1, y: 0 };
    if (p.x >= this.W + RIM) return { x: -1, y: 0 };
    return { x: 0, y: p.y <= -RIM ? 1 : -1 };
  }

  /** Takes a tank to the nearest spot on the rim. */
  toRim(b: Body) {
    const { W, H } = this;
    const gaps = [b.x, W - b.x, b.y, H - b.y];
    const nearest = gaps.indexOf(Math.min(...gaps));
    if (nearest === 0) b.x = -RIM;
    else if (nearest === 1) b.x = W + RIM;
    else if (nearest === 2) b.y = -RIM;
    else b.y = H + RIM;
    this.moveGhost(b, { dx: 0, dy: 0 });
  }

  /** Where a lob lands: the open cell in the ghost's line nearest the charged distance, or -1 for none. */
  lobTarget(p: Vec, charge: number, map: number[]): number {
    const { W, H } = this;
    const dir = this.inward(p);
    const len = dir.x ? W : H;
    const want = (charge / LOB_CHARGE) * (len - 1);
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < len; i++) {
      const depth = dir.x + dir.y > 0 ? i : len - 1 - i;
      const x = dir.x ? depth : clamp(Math.floor(p.x), 0, W - 1);
      const y = dir.y ? depth : clamp(Math.floor(p.y), 0, H - 1);
      const c = y * W + x;
      const d = Math.abs(i - want);
      if (map[c] === FLOOR && d < bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }
}

/** Turning keeps a tank's speed, but going back the way it came starts from a standstill. */
function speedUp(b: Body, angle: number) {
  if (Math.cos(angle - b.angle) < -0.5) b.go = 0;
  b.go = Math.min(1, b.go + TICK / SPEED_UP);
  b.angle = angle;
}

/** A step toward the middle of the lane. */
function towardLane(from: number, step: number) {
  const gap = Math.floor(from) + 0.5 - from;
  return from + Math.sign(gap) * Math.min(Math.abs(gap), step);
}

/** As far as a tank going from `from` toward `to` gets before the wall in its way, flush against it. */
function upToWall(from: number, to: number) {
  if (to > from) {
    const edge = Math.floor(to + HALF) - HALF - HAIR;
    return edge > from ? edge : from;
  }
  const edge = Math.floor(to - HALF) + 1 + HALF + HAIR;
  return edge < from ? edge : from;
}
