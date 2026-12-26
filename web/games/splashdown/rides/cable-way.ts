// Which way the cable cars go over the island, worked out from the marks in its world: from station to station, over
// whatever is below, and on pylons where the rope would sag too low. The server and browsers both do it and must agree
// to the last digit, so there is nothing here but + - * / and square roots.
import { cast, waterAt, type Mark, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { limit } from '../exact.ts';
import { BAY, EACH, WAITS, taken, type Cable, type Pylon, type Track } from './cable.ts';

/** How high a car's floor is over its station's. */
const SILL = 0.25;
/** How near a stop has to be to where another's mark says it leads, in metres. */
const NEAR = 14;
/**
 * How far straight out of a station it goes before it turns to the next, how much of that is level, whatever comes
 * after it, and how much room it is given over whatever is below.
 */
const OUT = 7.5;
const LEVEL = 5.5;
const CLEAR = 2.6;
const OUT_STEPS = Math.round(OUT / EACH);
const LEVEL_STEPS = Math.round(LEVEL / EACH);
/** Corners are rounded off from this far away, in this many steps. */
const TURN = 5;
const TURN_STEPS = 10;
/** How many times a stretch between two pylons may be split with another. */
const SPLITS = 7;

type Flat = { x: number; z: number };
/** `stop` is which of the line's stops it is, for one that is. */
type Corner = Flat & { stop?: number };
/** A track without its heights: where each step of it is, and the step that each stop is on. */
type Path = { x: number[]; z: number[]; at: number[] };

const apart = (a: Flat, b: Flat) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
/** The way the front of a piece looks: south until it is turned, by quarters. */
export const frontOf = (m: Mark) => ({ x: Math.round(Math.sin(m.yaw)) + 0, z: Math.round(Math.cos(m.yaw)) + 0 });

/**
 * Stops that lead to one another, in lines. A stop leads to whichever is nearest where its mark says, if any is near,
 * so the last may say anything.
 */
export function linesOf(stops: Mark[]): Mark[][] {
  const next = stops.map(m => {
    let best = -1;
    let least = NEAR * NEAR;
    stops.forEach((other, i) => {
      if (!m.to || other === m) return;
      const x = other.x - m.to[0];
      const z = other.z - m.to[2];
      const d = x * x + z * z;
      if (d < least) {
        least = d;
        best = i;
      }
    });
    return best;
  });
  const beside = stops.map((_, i) => stops.flatMap((_, j) => (next[i] === j || next[j] === i ? [j] : [])));
  const seen = new Set<number>();
  const lines: Mark[][] = [];
  const walk = (start: number) => {
    if (seen.has(start)) return;
    const line: Mark[] = [];
    for (let at: number | undefined = start; at !== undefined; at = beside[at].find(j => !seen.has(j))) {
      seen.add(at);
      line.push(stops[at]);
    }
    if (line.length > 1) lines.push(line);
  };
  // From an end of each, and then whatever goes round in a ring.
  stops.forEach((_, i) => {
    if (beside[i].length === 1) walk(i);
  });
  stops.forEach((_, i) => walk(i));
  return lines;
}

export function cableOf(w: World, stops: Mark[]): Cable {
  const paths = [pathOf(stops, 1), pathOf(stops, -1)] as const;
  const { heights, pylons } = climb(w, stops, paths);
  const tracks: [Track, Track] = [trackOf(paths[0], heights[0]), trackOf(paths[1], heights[1])];
  const xs = tracks.flatMap(t => [...t.x]);
  const zs = tracks.flatMap(t => [...t.z]);
  // The way round the outside of a bend is longer, but both take as long over it.
  const runs = stops
    .slice(1)
    .map((_, i) => Math.ceil(taken(Math.max(...tracks.map(t => t.stops[i + 1] - t.stops[i]))) / TICK));
  return {
    stops,
    tracks,
    pylons,
    runs,
    half: runs.reduce((sum, run) => sum + run + WAITS, 0),
    x0: Math.min(...xs) - 5,
    z0: Math.min(...zs) - 5,
    x1: Math.max(...xs) + 5,
    z1: Math.max(...zs) + 5,
  };
}

// ---- Along the ground
/** The way of the car on one side of the line. */
const pathOf = (stops: Mark[], side: 1 | -1) => evenly(rounded(corners(stops, side)));
/** Each bay, and the corners between it and the next. */
function corners(stops: Mark[], side: 1 | -1): Corner[] {
  const points: Corner[] = [];
  stops.forEach((m, i) => {
    const front = frontOf(m);
    const prev = stops[i - 1];
    const next = stops[i + 1];
    /** Whether another station is to its front or its back. */
    const toward = (o: Mark) => ((o.x - m.x) * front.x + (o.z - m.z) * front.z >= 0 ? 1 : -1);
    const [from, to] = next ? [m, next] : [prev, m];
    // To the right of the way the line goes.
    const px = -front.z;
    const pz = front.x;
    const off = (px * -(to.z - from.z) + pz * (to.x - from.x) >= 0 ? 1 : -1) * side * BAY;
    const x = m.x + px * off;
    const z = m.z + pz * off;
    const outside = (way: number) => ({ x: x + front.x * way * OUT, z: z + front.z * way * OUT });
    if (prev) points.push(outside(toward(prev)));
    points.push({ x, z, stop: i });
    if (next) points.push(outside(toward(next)));
  });
  return points;
}
/** The same with each corner that isn't a stop bent round in a curve. */
function rounded(points: Corner[]): Corner[] {
  return points.flatMap((p, i) => {
    const before = points[i - 1];
    const after = points[i + 1];
    if (p.stop !== undefined || !before || !after) return [p];
    /** Where the curve starts or ends, on the way to `o`. */
    const toward = (o: Flat) => {
      const l = apart(o, p);
      const k = Math.min(TURN, l * 0.45) / l;
      return { x: p.x + (o.x - p.x) * k, z: p.z + (o.z - p.z) * k };
    };
    const a = toward(before);
    const b = toward(after);
    return Array.from({ length: TURN_STEPS + 1 }, (_, j) => {
      const u = j / TURN_STEPS;
      const v = 1 - u;
      return { x: v * v * a.x + 2 * u * v * p.x + u * u * b.x, z: v * v * a.z + 2 * u * v * p.z + u * u * b.z };
    });
  });
}
/** The same at even steps, with every stop on one. */
function evenly(points: Corner[]): Path {
  const path: Path = { x: [], z: [], at: [] };
  let leg: Flat[] = [];
  for (const p of points) {
    leg.push(p);
    if (p.stop === undefined) continue;
    if (leg.length > 1) {
      stepAlong(leg, path);
    } else {
      path.x.push(p.x);
      path.z.push(p.z);
    }
    path.at.push(path.x.length - 1);
    leg = [p];
  }
  return path;
}
/** Adds even steps along a leg, all but its first point. */
function stepAlong(leg: Flat[], path: Path) {
  const far = [0];
  for (let i = 1; i < leg.length; i++) far.push(far[i - 1] + apart(leg[i], leg[i - 1]));
  const all = far[far.length - 1];
  const n = Math.max(2, Math.round(all / EACH));
  for (let i = 1, j = 1; i <= n; i++) {
    const d = (all * i) / n;
    while (j < far.length - 1 && far[j] < d) j++;
    const u = limit((d - far[j - 1]) / (far[j] - far[j - 1] || 1), 0, 1);
    path.x.push(leg[j - 1].x + (leg[j].x - leg[j - 1].x) * u);
    path.z.push(leg[j - 1].z + (leg[j].z - leg[j - 1].z) * u);
  }
}

// ---- How high it goes
/** The highest thing under a car there. */
function topAt(w: World, x: number, z: number, from: number) {
  let top = -1e9;
  for (const [i, j] of [
    [0, 0],
    [1.6, 0],
    [-1.6, 0],
    [0, 1.6],
    [0, -1.6],
  ])
    top = Math.max(top, cast(w, x + i, from, z + j, 0, -1, 0, from + 40)?.y ?? -1e9);
  return Math.max(top, waterAt(w, x, top, z) ?? top);
}
/** How high each step of both paths is. They rise together, so that one pylon carries both. */
function climb(w: World, stops: Mark[], paths: readonly [Path, Path]) {
  const pylons: Pylon[] = [];
  const heights = paths.map(p => new Float64Array(p.x.length));
  for (let i = 1; i < stops.length; i++) {
    const leg = new Leg(w, paths, i, stops[i - 1].y + SILL, stops[i].y + SILL, pylons);
    const { y, steps } = leg;
    for (const [n, { at }] of paths.entries()) {
      const a = at[i - 1];
      const b = at[i];
      for (let j = a; j <= b; j++) heights[n][j] = y[Math.round(((j - a) * steps) / (b - a))];
    }
  }
  return { heights, pylons };
}
/** From one stop to the next, in steps of the first path. `y` is how high a car is at each, and pylons are added to `pylons`. */
class Leg {
  readonly steps: number;
  readonly y: Float64Array;
  /** The lowest it may be at each step, to clear whatever is under either path. */
  private readonly need: Float64Array;
  private readonly w: World;
  private readonly paths: readonly [Path, Path];
  private readonly n: number;
  private readonly pylons: Pylon[];
  /** Over everything there is. */
  private readonly sky: number;
  constructor(w: World, paths: readonly [Path, Path], n: number, y0: number, y1: number, pylons: Pylon[]) {
    const [one, two] = paths;
    this.w = w;
    this.paths = paths;
    this.n = n;
    this.pylons = pylons;
    this.sky = Math.max(y0, y1) + 160;
    this.steps = one.at[n] - one.at[n - 1];
    this.y = new Float64Array(this.steps + 1);
    this.need = new Float64Array(this.steps + 1);
    const end = this.steps - OUT_STEPS;
    for (let j = OUT_STEPS; j <= end; j++) {
      const a = one.at[n - 1] + j;
      const b = this.beside(j);
      this.need[j] = Math.max(topAt(w, one.x[a], one.z[a], this.sky), topAt(w, two.x[b], two.z[b], this.sky)) + CLEAR;
    }
    this.y.fill(y0, 0, OUT_STEPS + 1);
    this.y.fill(y1, end);
    this.span(OUT_STEPS, end, y0, y1, 0);
    this.smooth();
  }
  /** The step of the second path beside step `j`. */
  private beside(j: number) {
    const [one, two] = this.paths;
    const from = two.at[this.n - 1];
    return from + Math.round((j * (two.at[this.n] - from)) / (one.at[this.n] - one.at[this.n - 1]));
  }
  /** Hangs the rope from step `p` to step `q`, and puts a pylon where that is lowest over what it has to clear. */
  private span(p: number, q: number, yp: number, yq: number, deep: number) {
    const { y, need, steps } = this;
    const sag = Math.min((q - p) * EACH * 0.02, 3);
    let worst = -1;
    let short = 0;
    for (let j = p; j <= q; j++) {
      const u = (j - p) / (q - p || 1);
      y[j] = yp + (yq - yp) * u - 4 * sag * u * (1 - u);
      if (j > OUT_STEPS && j < steps - OUT_STEPS && need[j] - y[j] > short) {
        short = need[j] - y[j];
        worst = j;
      }
    }
    if (worst < 0 || deep > SPLITS) return;
    const j = Math.round(limit(worst, OUT_STEPS + 2, steps - OUT_STEPS - 2));
    if (j <= p + 1 || j >= q - 1) return;
    const h = need[worst] + 0.8;
    this.pylons.push(this.pylonAt(j, h));
    this.span(p, j, yp, h, deep + 1);
    this.span(j, q, h, yq, deep + 1);
  }
  private pylonAt(j: number, y: number): Pylon {
    const [one, two] = this.paths;
    const a = one.at[this.n - 1] + j;
    const b = this.beside(j);
    const x = (one.x[a] + two.x[b]) / 2;
    const z = (one.z[a] + two.z[b]) / 2;
    const next = Math.min(one.at[this.n], a + 1);
    const dx = one.x[next] - one.x[a - 1];
    const dz = one.z[next] - one.z[a - 1];
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    const foot = cast(this.w, x, this.sky, z, 0, -1, 0, this.sky + 40)?.y ?? 0;
    return { x, z, foot, y, dx: dx / l, dz: dz / l };
  }
  /**
   * The rope runs over the wheels of a pylon in a curve, and bends more gently still outside a station, from where a
   * car is clear of its deck.
   */
  private smooth() {
    const { y, steps } = this;
    for (let pass = 0; pass < 3; pass++) {
      const was = y.slice();
      for (let j = LEVEL_STEPS + 1; j < steps - LEVEL_STEPS; j++) {
        const fromEnd = Math.min(j, steps - j) - LEVEL_STEPS;
        const either = Math.min(fromEnd, fromEnd < 24 ? 9 : 5);
        let sum = 0;
        for (let e = -either; e <= either; e++) sum += was[j + e];
        y[j] = sum / (2 * either + 1);
      }
    }
  }
}
/** It points level in its bay, and leans round a corner no quicker than its own length. */
function trackOf({ x, z, at }: Path, y: Float64Array): Track {
  const n = x.length;
  const dx = new Float64Array(n);
  const dz = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, i - 3);
    const q = Math.min(n - 1, i + 3);
    const ahead = { x: x[q] - x[p], z: z[q] - z[p] };
    const l = Math.sqrt(ahead.x * ahead.x + ahead.z * ahead.z) || 1;
    dx[i] = ahead.x / l;
    dz[i] = ahead.z / l;
  }
  return { x: Float64Array.from(x), y, z: Float64Array.from(z), dx, dz, stops: at.map(i => i * EACH) };
}
