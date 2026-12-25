// Finds the island's people a way on foot from one place to another, over the floors as they really are (ground.ts).
import type { World } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import { STEP, amid, between, keyOf, mid, over, stand, straight, type About } from './ground.ts';

/**
 * What `stand` said in the middle of a metre and halfway to the next, for a search, which comes to each from all sides:
 * where, how high it was asked about, and the answer, or NaN for null. One takes the place of another now and then, and
 * only what `known` marks counts.
 */
const KEPT = 1 << 14;
const spots = new Float64Array(KEPT);
const highs = new Float64Array(KEPT);
const under = new Float64Array(KEPT);
const known = new Uint32Array(KEPT);
let asking = 0;
function stood(w: World, x: number, z: number, y: number): number | null {
  const at = (z + w.d) * 2 * 4096 + (x + w.w) * 2;
  const n = (at * 7 + Math.floor(y * 8) * 911) & (KEPT - 1);
  if (known[n] === asking && spots[n] === at && highs[n] === y) {
    const h = under[n];
    return h === h ? h : null;
  }
  const h = stand(w, x, z, y);
  known[n] = asking;
  spots[n] = at;
  highs[n] = y;
  under[n] = h ?? NaN;
  return h;
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
/** The most metres any search looks at. */
const MOST = 2400;
/**
 * Every place one search has come to: where, how high, from which, how far that is and at least all the way through it,
 * and whether it is done with. `heap` has those still to look at, nearest first.
 */
const SPACE = MOST * 8 + 1;
const atX = new Float64Array(SPACE);
const atY = new Float64Array(SPACE);
const atZ = new Float64Array(SPACE);
const came = new Int32Array(SPACE);
const cost = new Float64Array(SPACE);
const rank = new Float64Array(SPACE);
const done = new Uint8Array(SPACE);
const heap = new Int32Array(SPACE);
/**
 * Which of those is at a metre and a height (keyOf), in the first free place from where that would be, `held` saying
 * whether what is there is this search's.
 */
const PLACES = 1 << 16;
const keys = new Float64Array(PLACES);
const at = new Int32Array(PLACES);
const held = new Uint32Array(PLACES);
let search = 0;
/** How many places it has come to, and how many of those are in the heap. */
let made = 0;
let size = 0;
function placeOf(key: number): number {
  let p = Math.imul(key, 0x9e3779b1) >>> 16;
  while (held[p] === search && keys[p] !== key) p = (p + 1) & (PLACES - 1);
  return p;
}

/** Another place come to, `by` way of which, `far` being how far that is, and `left` at the least from there on. */
function add(x: number, y: number, z: number, by: number, far: number, left: number, key: number) {
  const n = made++;
  const r = far + left;
  const place = placeOf(key);
  atX[n] = x;
  atY[n] = y;
  atZ[n] = z;
  came[n] = by;
  cost[n] = far;
  rank[n] = r;
  done[n] = 0;
  held[place] = search;
  keys[place] = key;
  at[place] = n;
  let a = size++;
  while (a) {
    const p = (a - 1) >> 1;
    if (rank[heap[p]] <= r) break;
    heap[a] = heap[p];
    a = p;
  }
  heap[a] = n;
}
/** Takes the nearest of them off the heap. */
function pop(): number {
  const top = heap[0];
  const n = heap[--size];
  const r = rank[n];
  if (!size) return top;
  let a = 0;
  for (;;) {
    let k = a * 2 + 1;
    if (k >= size) break;
    if (k + 1 < size && rank[heap[k + 1]] < rank[heap[k]]) k++;
    if (rank[heap[k]] >= r) break;
    heap[a] = heap[k];
    a = k;
  }
  heap[a] = n;
  return top;
}
/** At least how far it is from one metre to another, straight or slantwise. */
function leastTo(x: number, z: number, gx: number, gz: number): number {
  const i = Math.abs(x - gx);
  const k = Math.abs(z - gz);
  return Math.max(i, k) + 0.42 * Math.min(i, k);
}

/**
 * The corners of a way there on foot, the last of them the place itself, or null if there is none within `most` metres
 * looked at. Between two of them the floor is never far from a straight line, so whoever is told only the corners knows
 * how high it is. `same` is for another way asked for in the same breath, when nothing on the island can have changed.
 */
export function way(w: World, from: Spot, to: Spot, most = MOST, same = false): Spot[] | null {
  if (!same) asking++;
  const about = between(w, from, to);
  if (straight(w, from, to, undefined, about)) return corners(w, [from, to], about);
  const end = seek(w, from, to, most, about);
  if (end < 0) return null;
  const all: Spot[] = [to];
  for (let n = came[end]; n >= 0; n = came[n]) all.push({ x: atX[n], y: atY[n], z: atZ[n] });
  all.push(from);
  all.reverse();
  return corners(w, tight(w, all, about), about);
}
/** Which of the places come to is the one asked for, or -1 if it isn't come to. */
function seek(w: World, from: Spot, to: Spot, most: number, about: About): number {
  const gx = mid(to.x);
  const gz = mid(to.z);
  const x0 = mid(from.x);
  const z0 = mid(from.z);
  const y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return -1;
  search++;
  made = size = 0;
  add(x0, y0, z0, -1, 0, leastTo(x0, z0, gx, gz), keyOf(w, x0, z0, y0));
  for (let looked = 0; size && looked < most;) {
    const n = pop();
    if (done[n]) continue;
    done[n] = 1;
    looked++;
    if (atX[n] === gx && atZ[n] === gz && Math.abs(atY[n] - to.y) < STEP) return n;
    spread(w, n, gx, gz, about);
  }
  return -1;
}
/** On from one place to each of the metres round it that is nearer this way than any before. */
function spread(w: World, n: number, gx: number, gz: number, about: About) {
  const nx = atX[n];
  const ny = atY[n];
  const nz = atZ[n];
  for (let a = 0; a < 8; a++) {
    const x = nx + DX[a];
    const z = nz + DZ[a];
    const far = cost[n] + (a < 4 ? 1 : 1.42);
    const had = placeOf(keyOf(w, x, z, ny));
    if (held[had] === search && cost[at[had]] <= far) continue;
    const y = over(w, nx, ny, nz, DX[a], DZ[a], stood);
    if (y === null || ((x !== gx || z !== gz) && amid(w, x, y, z, about))) continue;
    const key = keyOf(w, x, z, y);
    const place = placeOf(key);
    if (held[place] === search) {
      if (cost[at[place]] <= far) continue;
      done[at[place]] = 1;
    }
    add(x, y, z, n, far, leastTo(x, z, gx, gz), key);
  }
}
/** Pulled tight: from each corner straight to the furthest metre they can walk to. */
function tight(w: World, all: readonly Spot[], about: About): Spot[] {
  const out = [all[0]];
  for (let i = 0; i < all.length - 1;) {
    let next = i + 1;
    for (let far = Math.min(all.length - 1, i + 24); far > next; far -= far - next > 8 ? 4 : 1) {
      if (straight(w, all[i], all[far], undefined, about)) {
        next = far;
        break;
      }
    }
    out.push(all[next]);
    i = next;
  }
  return out;
}

/** How far the floor may be from the line between two corners, in metres. */
const STRAYS = 0.45;
/** Every corner but the first, and another wherever the floor is further than that from the line between two. */
function corners(w: World, all: readonly Spot[], about: About): Spot[] {
  const out: Spot[] = [];
  const floors: number[] = [];
  for (let i = 1; i < all.length; i++) {
    if (straight(w, all[i - 1], all[i], floors, about)) bends(all[i - 1], all[i], floors, out);
    out.push(all[i]);
  }
  return out;
}
function bends(from: Spot, to: Spot, floors: readonly number[], out: Spot[]) {
  const n = floors.length;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  let y = from.y;
  for (let j = 0, was = 0; j < n - 1; j++) {
    if (!strays(floors, y, was, j)) continue;
    y = floors[j];
    out.push({ x: from.x + (dx * (j + 1)) / n, y, z: from.z + (dz * (j + 1)) / n });
    was = j + 1;
  }
}
/** Whether going straight on from the last corner, at `y`, past here strays too far from any floor there has been. */
function strays(floors: readonly number[], y: number, was: number, j: number): boolean {
  for (let q = was; q <= j; q++) {
    if (Math.abs(floors[q] - (y + ((floors[j + 1] - y) * (q + 1 - was)) / (j + 2 - was))) > STRAYS) return true;
  }
  return false;
}
