// The mountain stream of Alpine Pass: it finds its own way down whatever land it is laid over.
import { type Kit, hash } from '../../../engine/kit.ts';
import { BED, FOAM, PEBBLE, POUR, SPRAY } from '../../../engine/pieces/pass.ts';
import { colour, num, points } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

type Course = [x: number, z: number][];
/** A cell of the stream: how far along the course it is and on which leg, the land there, and its water's height. */
type Cell = { x: number; z: number; s: number; leg: number; land: number; y: number };
type Stream = { grid: Grid; wet: Map<number, Cell> };
/** The heights of the banks, by cell, and which of them are beside the water. */
type Banks = { heights: Map<number, number>; rim: Set<number> };

const DEEP = 0.3;
/** How far to either side the banks may reach into a hill. */
const REACH = 20;
/** The most that a walker climbs in a step, so the most that neighbouring cells differ by. */
const STEP = 0.5;
const NEXT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The metre cells round a course, each with a number to go by. */
class Grid {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  constructor(course: Course, reach: number) {
    const xs = course.map(p => p[0]);
    const zs = course.map(p => p[1]);
    this.x0 = Math.floor(Math.min(...xs) - reach);
    this.x1 = Math.ceil(Math.max(...xs) + reach);
    this.z0 = Math.floor(Math.min(...zs) - reach);
    this.z1 = Math.ceil(Math.max(...zs) + reach);
  }
  key(x: number, z: number) {
    return (z - this.z0) * (this.x1 - this.x0) + (x - this.x0);
  }
  cell(key: number): [x: number, z: number] {
    const w = this.x1 - this.x0;
    return [this.x0 + (key % w), this.z0 + Math.floor(key / w)];
  }
  has(x: number, z: number) {
    return x >= this.x0 && x < this.x1 && z >= this.z0 && z < this.z1;
  }
}

/** Where along a line of points a place is nearest: how far off it, how far along, and on which leg. */
function along(course: Course, x: number, z: number) {
  let bestOff = Infinity;
  let bestS = 0;
  let bestLeg = 0;
  for (let i = 1, s = 0; i < course.length; i++) {
    const ax = course[i - 1][0];
    const az = course[i - 1][1];
    const dx = course[i][0] - ax;
    const dz = course[i][1] - az;
    const l2 = dx * dx + dz * dz;
    const l = l2 > 0 ? Math.sqrt(l2) : 1e-9;
    let t = ((x - ax) * dx + (z - az) * dz) / (l * l);
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const off = Math.sqrt(ex * ex + ez * ez);
    if (off < bestOff - 1e-9) {
      bestOff = off;
      bestS = s + t * l;
      bestLeg = i - 1;
    }
    s += l;
  }
  return { off: bestOff, s: bestS, leg: bestLeg };
}

/** Every cell whose middle is within `half` of the course. */
function wetCells(k: Kit, course: Course, half: number, grid: Grid) {
  const wet = new Map<number, Cell>();
  for (let z = grid.z0; z < grid.z1; z++) {
    for (let x = grid.x0; x < grid.x1; x++) {
      const { off, s, leg } = along(course, x + 0.5, z + 0.5);
      if (off <= half) wet.set(grid.key(x, z), { x, z, s, leg, land: k.surface(x, z), y: 0 });
    }
  }
  return wet;
}

/** The water lies below the lowest ground round each cell, and never higher than anywhere upstream of it. */
function setLevels(k: Kit, { grid, wet }: Stream) {
  const lowest = new Map<number, number>();
  for (const c of wet.values()) {
    let y = Infinity;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++)
        y = Math.min(y, wet.get(grid.key(c.x + i, c.z + j))?.land ?? k.surface(c.x + i, c.z + j));
    }
    const metre = Math.floor(c.s);
    lowest.set(metre, Math.min(lowest.get(metre) ?? Infinity, y - 0.2));
  }
  const metres = [...lowest.keys()].sort((a, b) => a - b);
  let level = Infinity;
  for (const metre of metres) {
    level = Math.min(lowest.get(metre) ?? Infinity, level);
    lowest.set(metre, level);
  }
  for (const c of wet.values()) c.y = lowest.get(Math.floor(c.s)) ?? c.y;
}

/** No step in the bed too high to walk up: where the land falls faster, the stream cuts back into it upstream. */
function easeSteps({ grid, wet }: Stream) {
  for (let changed = true; changed;) {
    changed = false;
    for (const c of wet.values()) {
      for (const [i, j] of NEXT) {
        const n = wet.get(grid.key(c.x + i, c.z + j));
        if (n && c.y > n.y + STEP + 1e-9) {
          c.y = n.y + STEP;
          changed = true;
        }
      }
    }
  }
}

/** The height of a bank at x, z: just above the highest water beside it, and a step above the deepest bed. */
function bankHeight(k: Kit, { grid, wet }: Stream, x: number, z: number) {
  let top = -Infinity;
  let bed = Infinity;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const n = wet.get(grid.key(x + i, z + j));
      if (!n) continue;
      top = Math.max(top, n.y);
      bed = Math.min(bed, n.y - DEEP);
    }
  }
  return Math.min(k.surface(x, z), Math.max(top + 0.15, bed + STEP));
}

/** The banks: just above the water beside it, then up no more than a step a metre until they meet the land. */
function banksOf(k: Kit, stream: Stream): Banks {
  const { grid, wet } = stream;
  const heights = new Map<number, number>();
  const queue: number[] = [];
  for (const c of wet.values()) {
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const [x, z] = [c.x + i, c.z + j];
        const key = grid.key(x, z);
        if (wet.has(key) || !grid.has(x, z) || heights.has(key)) continue;
        heights.set(key, bankHeight(k, stream, x, z));
        queue.push(key);
      }
    }
  }
  const rim = new Set(heights.keys());
  // The queue grows as it is walked.
  for (const key of queue) {
    const [x, z] = grid.cell(key);
    const up = heights.get(key)! + STEP;
    for (const [i, j] of NEXT) {
      const n = grid.key(x + i, z + j);
      if (!grid.has(x + i, z + j) || wet.has(n) || rim.has(n)) continue;
      if (up < k.surface(x + i, z + j) - 1e-9 && up < (heights.get(n) ?? Infinity) - 1e-9) {
        heights.set(n, up);
        queue.push(n);
      }
    }
  }
  return { heights, rim };
}

function digBanks(k: Kit, grid: Grid, { heights, rim }: Banks, c: string) {
  for (const [key, y] of heights) {
    const [x, z] = grid.cell(key);
    k.dig(x, z, x + 1, z + 1, y, rim.has(key) ? c : undefined);
  }
}

/**
 * Water in runs along x at one height on one leg, each flowing along its leg, with the lanes of the current lined up
 * from cell to cell.
 */
function layWater(k: Kit, course: Course, wet: Map<number, Cell>) {
  const flow = course.slice(1).map((p, i) => {
    const dx = p[0] - course[i][0];
    const dz = p[1] - course[i][1];
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l] as const;
  });
  const cells = [...wet.values()].sort((a, b) => a.z - b.z || a.x - b.x);
  const joins = (a: Cell, b: Cell) => b.z === a.z && b.x === a.x + 1 && b.y === a.y && b.leg === a.leg;
  for (let i = 0; i < cells.length;) {
    const c = cells[i];
    let j = i + 1;
    while (j < cells.length && joins(cells[j - 1], cells[j])) j++;
    const end = cells[j - 1].x + 1;
    const [dx, dz] = flow[c.leg];
    const [px, pz] = course[c.leg];
    const mx = (c.x + end) / 2;
    const mz = c.z + 0.5;
    k.water(c.x, c.z, end, c.z + 1, c.y, [dx, dz, (mx - px) * dz - (mz - pz) * dx]);
    for (let x = c.x; x < end; x++) k.dig(x, c.z, x + 1, c.z + 1, c.y - DEEP, BED);
    i = j;
  }
}

/** Water pouring over the face of every step, and a little froth, never the same twice, on the pool below it. */
function cascades(k: Kit, { grid, wet }: Stream) {
  for (const c of wet.values()) {
    for (const [i, j] of NEXT) {
      const n = wet.get(grid.key(c.x + i, c.z + j));
      if (!n || n.s <= c.s || c.y - n.y < 0.2) continue;
      const ex = c.x + 0.5 + i * 0.5;
      const ez = c.z + 0.5 + j * 0.5;
      const drop = c.y - n.y;
      const r = hash(c.x, c.z, i + 2 * j + 40);
      const l = 0.45 + 0.4 * r;
      const u = (r - 0.5) * (1 - l);
      k.deco(i ? 0.12 : 1, drop + 0.01, i ? 1 : 0.12, POUR, ex + i * 0.06, n.y - 0.02, ez + j * 0.06);
      const a = i ? 0 : u;
      const b = i ? u : 0;
      const out = 0.3 + 0.15 * r;
      k.deco(i ? 0.1 : l, drop * 0.7, i ? l : 0.1, FOAM, ex + i * 0.13 + a, n.y - 0.02, ez + j * 0.13 + b);
      k.deco(i ? 2 * out - 0.3 : l, 0.04, i ? l : 2 * out - 0.3, SPRAY, ex + i * out - a, n.y, ez + j * out - b);
    }
  }
}

/**
 * A mountain stream that runs downhill from the first of its points to the last, over whatever land is there. Its water
 * is 0.3 m deep and lies a little below the lower bank wherever it is; where the land drops it drops too, half a metre
 * at most at a time, over a cascade. Each bank climbs from the water no steeper than can be walked, cut back into the
 * hillside as far as it needs, so it can be left anywhere.
 */
piece(
  'Terrain and water',
  'ground',
  'Beck',
  { course: points([-14, -4], [0, 0], [14, 6]), w: num(3, 2, 6, 1), bank: colour(PEBBLE) },
  (k, { course, w, bank }) => {
    if (course.length < 2) return;
    const half = w / 2;
    const grid = new Grid(course, half + REACH);
    const wet = wetCells(k, course, half, grid);
    if (!wet.size) return;
    const stream = { grid, wet };
    setLevels(k, stream);
    easeSteps(stream);
    digBanks(k, grid, banksOf(k, stream), bank);
    layWater(k, course, wet);
    cascades(k, stream);
  },
);
