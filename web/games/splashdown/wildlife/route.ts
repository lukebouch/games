// Finds an animal a way over the ground that is longer than a straight line.
import { can, walks, type Land, type Needs } from './ground.ts';

/** How many metres across the ground looked at for a way round is, and how many of them are looked at. */
const SPAN = 112;
const MOST = 3600;
const from = new Int32Array(SPAN * SPAN);
const cost = new Float32Array(SPAN * SPAN);
/**
 * Of each metre looked at, which search last came to it, which last worked out whether it can be stood on, and that:
 * how high, or NaN if it can't. Older than this search, they count for nothing, so nothing has to be cleared for each.
 */
const come = new Uint32Array(SPAN * SPAN);
const felt = new Uint32Array(SPAN * SPAN);
const foot = new Float64Array(SPAN * SPAN);
let search = 0;
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Those come to and not yet gone on from, the likeliest first: a heap, by how far the whole way would be. */
const heap = new Int32Array(MOST * 8 + 8);
const rank = new Float32Array(MOST * 8 + 8);
let size = 0;
function push(i: number, r: number) {
  let a = size++;
  while (a) {
    const p = (a - 1) >> 1;
    if (rank[p] <= r) break;
    heap[a] = heap[p];
    rank[a] = rank[p];
    a = p;
  }
  heap[a] = i;
  rank[a] = r;
}
function pop(): number {
  const top = heap[0];
  const i = heap[--size];
  const r = rank[size];
  let a = 0;
  for (;;) {
    let k = a * 2 + 1;
    if (k >= size) break;
    if (k + 1 < size && rank[k + 1] < rank[k]) k++;
    if (rank[k] >= r) break;
    heap[a] = heap[k];
    rank[a] = rank[k];
    a = k;
  }
  heap[a] = i;
  rank[a] = r;
  return top;
}

/** The land and whoever is asking, and the corner of the ground looked at, in metres of the land. */
let land: Land;
let needs: Needs;
let ox = 0;
let oz = 0;
/** Which metre of the land one of those looked at is, or -1 off it. */
function cell(i: number): number {
  const x = (i % SPAN) + ox;
  const z = ((i / SPAN) | 0) + oz;
  return x < 0 || z < 0 || x >= land.w || z >= land.d ? -1 : z * land.w + x;
}
function heightOf(c: number): number {
  const y = land.y[c];
  if (needs.float === undefined) return y;
  const afloat = land.water[c] - needs.float;
  return afloat > y ? afloat : y;
}
/** How high its feet are in one of those looked at, or NaN if it can't stand there. */
function feel(i: number): number {
  if (felt[i] === search) return foot[i];
  felt[i] = search;
  const c = cell(i);
  return (foot[i] = can(land, needs, c) ? heightOf(c) : NaN);
}
function begin() {
  if (++search > 0xfffffff0) {
    come.fill(0);
    felt.fill(0);
    search = 1;
  }
  size = 0;
}

/**
 * Whether it can go across a corner: neither of the two metres beside it may be a step too high or too low, as setting
 * off from anywhere but the middle of a metre it goes over one of them. `here` and `there` are how high both ends are.
 */
function slips(p: number, q: number, here: number, there: number): boolean {
  const { step } = needs;
  const b = feel(p);
  if (!(Math.abs(b - here) <= step && Math.abs(b - there) <= step)) return false;
  const c = feel(q);
  return Math.abs(c - here) <= step && Math.abs(c - there) <= step;
}
/** Looks for a way from one metre to another, leaving in `from` how it came to each. */
function explore(first: number, goal: number): boolean {
  const gx = goal % SPAN;
  const gz = (goal / SPAN) | 0;
  const left = (x: number, z: number) => {
    const a = x > gx ? x - gx : gx - x;
    const b = z > gz ? z - gz : gz - z;
    return a > b ? a + 0.42 * b : b + 0.42 * a;
  };
  const { step } = needs;
  cost[first] = 0;
  from[first] = -1;
  come[first] = search;
  push(first, left(first % SPAN, (first / SPAN) | 0));
  for (let seen = 0; size && seen < MOST; seen++) {
    const i = pop();
    if (i === goal) break;
    const x = i % SPAN;
    const z = (i / SPAN) | 0;
    // Where it sets off from may be somewhere it couldn't go.
    const here = i === first ? heightOf(cell(i)) : foot[i];
    const so = cost[i];
    for (let a = 0; a < 8; a++) {
      const nx = x + DX[a];
      const nz = z + DZ[a];
      if (nx < 1 || nz < 1 || nx > SPAN - 2 || nz > SPAN - 2) continue;
      const j = nz * SPAN + nx;
      const all = so + (a < 4 ? 1 : 1.42);
      if (come[j] === search && all >= cost[j]) continue;
      // Where it can't stand is NaN, which is within a step of nothing.
      const there = feel(j);
      if (!(Math.abs(there - here) <= step)) continue;
      if (a > 3 && !slips(i + DX[a], i + DZ[a] * SPAN, here, there)) continue;
      cost[j] = all;
      from[j] = i;
      come[j] = search;
      push(j, all + left(nx, nz));
    }
  }
  return come[goal] === search;
}

/** The metres of the way found, first to last. */
function trace(goal: number): number[] {
  const back: number[] = [];
  for (let i = goal; i >= 0; i = from[i]) back.push(i);
  return back.reverse();
}
/** Pulls it tight: from each corner straight to the furthest metre it can walk to. At most `most` corners. */
function tighten(back: readonly number[], x0: number, z0: number, x1: number, z1: number, most: number): number[] {
  const last = back.length - 1;
  const at = (i: number): [number, number] =>
    i === last
      ? [x1, z1]
      : [(back[i] % SPAN) + ox + 0.5 - land.w / 2, Math.floor(back[i] / SPAN) + oz + 0.5 - land.d / 2];
  const out: number[] = [];
  let x = x0;
  let z = z0;
  for (let i = 0; i < last && out.length < most * 2;) {
    let next = i + 1;
    for (let far = Math.min(last, i + 40); far > next; far -= far - next > 8 ? 4 : 1) {
      const [tx, tz] = at(far);
      if (walks(land, needs, x, z, tx, tz) !== 1) continue;
      next = far;
      break;
    }
    [x, z] = at(next);
    out.push(x, z);
    i = next;
  }
  return out;
}

const inside = (x: number, z: number) => x >= 1 && z >= 1 && x <= SPAN - 2 && z <= SPAN - 2;
/**
 * The corners of a way there, the last of them the place itself, or null if there is none near by. At most `most` of
 * them.
 */
export function route(l: Land, n: Needs, x0: number, z0: number, x1: number, z1: number, most = 8): number[] | null {
  if (walks(l, n, x0, z0, x1, z1) === 1) return [x1, z1];
  land = l;
  needs = n;
  ox = Math.floor((x0 + x1) / 2 + l.w / 2) - SPAN / 2;
  oz = Math.floor((z0 + z1) / 2 + l.d / 2) - SPAN / 2;
  const sx = Math.floor(x0 + l.w / 2) - ox;
  const sz = Math.floor(z0 + l.d / 2) - oz;
  const gx = Math.floor(x1 + l.w / 2) - ox;
  const gz = Math.floor(z1 + l.d / 2) - oz;
  if (!inside(sx, sz) || !inside(gx, gz)) return null;
  const goal = gz * SPAN + gx;
  if (!can(l, n, cell(goal))) return null;
  begin();
  return explore(sz * SPAN + sx, goal) ? tighten(trace(goal), x0, z0, x1, z1, most) : null;
}
