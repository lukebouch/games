// Where the island's people can walk: the floors as they really are, jetties, decks and doorsteps among them, a metre
// at a time and only as far as somebody asks.
// The server finds the ways, and browsers stand feet on the same floors.
import { cast, wadeDepth, type Post, type World } from '../../../engine/world.ts';
import { fits } from '../../../engine/body.ts';
import type { Spot } from '../parts.ts';
import { inTheWay } from '../railway/line.ts';
import { clear, fieldOf, strewn } from '../toys/toy.ts';

/** How high a step they take, up or down, in metres. */
export const STEP = 0.6;
/** How far out from whoever is fishing a float lies. */
export const CASTS = 5;
/** What may lie at their feet, and how much room they need over that. */
const LITTLE = 0.56;
const ROOM = 1.35;
/** How wet they will get their feet, in metres. */
const WET = 0.1;

/** How high the floor is there, for somebody drawn at about `y`. */
export function footing(w: World, x: number, z: number, y: number): number {
  const h = cast(w, x, y + 0.8, z, 0, -1, 0, 1.7);
  return h && h.dist > 1e-6 ? h.y : y;
}
/**
 * The floor to stand on there, a step or less from `y`, or null where there is none, no room over it, water, or a train
 * to come.
 */
export function stand(w: World, x: number, z: number, y: number): number | null {
  if (Math.abs(x) > w.w / 2 - 2 || Math.abs(z) > w.d / 2 - 2) return null;
  const h = cast(w, x, y + STEP + 0.02, z, 0, -1, 0, STEP * 2 + 0.04);
  if (
    !h ||
    h.dist < 1e-6 ||
    !fits(w, x, h.y + LITTLE, z, ROOM) ||
    wadeDepth(w, x, h.y + 0.01, z) > WET ||
    inTheWay(x, h.y, z, -0.2)
  )
    return null;
  return h.y;
}
/** Nothing at all over a spot for that far up, for a metre and a half round it. */
export function open(w: World, { x, y, z }: Spot, up = 40, round = 1.4): boolean {
  for (const [i, k] of [
    [0, 0],
    [round, round],
    [-round, round],
    [round, -round],
    [-round, -round],
  ]) {
    if (cast(w, x + i, y + 1.2, z + k, 0, 1, 0, up)) return false;
  }
  return true;
}
/** The middle of the metre a place is in. */
const mid = (n: number) => Math.floor(n) + 0.5;
const keyOf = (w: World, x: number, z: number, y: number) =>
  (Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)) * 256 + Math.round(y * 2) + 20;
/**
 * The next metre over, and how high it is, or null if they can't get there from here. Looked at halfway too, for a
 * fence between. `on` is what finds the floor.
 */
function over(w: World, x: number, y: number, z: number, i: number, k: number, on = stand): number | null {
  const half = on(w, x + i / 2, z + k / 2, y);
  return half === null ? null : on(w, x + i, z + k, half);
}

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

/** Everywhere within `r` metres that can be walked to from a place, nearest first, up to `most` metres of it. */
export function patch(w: World, from: Spot, r: number, most = 900): Spot[] {
  const x0 = mid(from.x);
  const z0 = mid(from.z);
  const y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return [];
  const all: Spot[] = [{ x: x0, y: y0, z: z0 }];
  const seen = new Set([keyOf(w, x0, z0, y0)]);
  for (let n = 0; n < all.length && all.length < most; n++) {
    const { x, y, z } = all[n];
    for (const [i, k] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if ((x + i - x0) ** 2 + (z + k - z0) ** 2 > r * r) continue;
      // Most have been come to before, at much this height.
      const about = keyOf(w, x + i, z + k, y);
      if (seen.has(about)) continue;
      const to = over(w, x, y, z, i, k);
      if (to === null) continue;
      const key = keyOf(w, x + i, z + k, to);
      if (!seen.has(key)) {
        seen.add(key);
        all.push({ x: x + i, y: to, z: z + k });
      }
    }
  }
  return all;
}

/** How far from their middle they are kept from whatever else stands about for this match. */
const CLEAR = 0.26;
/** Whatever stands about, by each metre that any of it is in the way in. */
type About = Map<number, Post[]>;
const metre = (x: number, z: number) => Math.floor(z) * 4096 + Math.floor(x);
/**
 * Whatever stands about that is in the way of somebody going from one of those places to the other: everything within
 * reach, but for what they are in already or are going into, as a bed is.
 */
function between(w: World, a: Spot, b: Spot): About {
  const all: About = new Map();
  for (const l of strewn(w)) {
    const r = l.r + CLEAR;
    if (!(
      Math.abs(l.x - a.x) < 70 &&
      Math.abs(l.z - a.z) < 70 &&
      (l.x - a.x) ** 2 + (l.z - a.z) ** 2 > r * r &&
      (l.x - b.x) ** 2 + (l.z - b.z) ** 2 > r * r
    ))
      continue;
    for (let z = Math.floor(l.z - r); z <= Math.floor(l.z + r); z++) {
      for (let x = Math.floor(l.x - r); x <= Math.floor(l.x + r); x++) {
        const c = metre(x, z);
        const had = all.get(c);
        if (had) had.push(l);
        else all.set(c, [l]);
      }
    }
  }
  return all;
}
const inIt = (l: Post, x: number, y: number, z: number) =>
  (l.x - x) ** 2 + (l.z - z) ** 2 < (l.r + CLEAR) ** 2 && y < l.y1 && y + 1.5 > l.y0;
/** Whether something stands about there. */
export const taken = (w: World, x: number, y: number, z: number) =>
  strewn(w).some(l => inIt(l, x, y, z)) || !clear(w, x, z, CLEAR);
/** The same, of only what is `about`. */
function amid(w: World, x: number, y: number, z: number, about: About): boolean {
  const near = about.get(metre(x, z));
  if (near) {
    for (const l of near) {
      if (inIt(l, x, y, z)) return true;
    }
  }
  return !clear(w, x, z, CLEAR);
}

/** How far apart a straight line is looked at, in metres. */
const EVERY = 0.3;
/** Whether they can walk straight there. The floors on the way go into `floors`, if that is given. */
export function straight(w: World, a: Spot, b: Spot, floors?: number[], about = between(w, a, b)): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / EVERY));
  let y = a.y;
  if (floors) floors.length = 0;
  for (let i = 1; i <= n; i++) {
    const at = stand(w, a.x + (dx * i) / n, a.z + (dz * i) / n, y);
    if (at === null || (i < n && amid(w, a.x + (dx * i) / n, at, a.z + (dz * i) / n, about))) return false;
    y = at;
    floors?.push(y);
  }
  return Math.abs(y - b.y) < STEP;
}
/**
 * What of the island can change where they can walk, as it is now: what is strewn about, where the toys stand, and the
 * snow.
 */
export type Lie = { strewn: readonly Post[]; toys: readonly (readonly (readonly number[])[])[]; high: World['high'] };
export const lieOf = (w: World): Lie => ({
  strewn: strewn(w),
  toys: fieldOf(w)?.toys.map(t => t.rounds) ?? [],
  high: w.high,
});
/** Whether it is all still so. While there is any snow about nothing is, as that may be on the move. */
export function same({ strewn: about, toys, high }: Lie, w: World): boolean {
  const now = fieldOf(w)?.toys ?? [];
  return (
    !high &&
    !w.high &&
    strewn(w) === about &&
    now.length === toys.length &&
    now.every(
      ({ rounds: r }, i) =>
        r === toys[i] || (r.length === toys[i].length && r.every((q, n) => q.every((v, k) => v === toys[i][n][k]))),
    )
  );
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
function placeOf(key: number): number {
  let p = Math.imul(key, 0x9e3779b1) >>> 16;
  while (held[p] === search && keys[p] !== key) p = (p + 1) & (PLACES - 1);
  return p;
}

/**
 * The corners of a way there on foot, the last of them the place itself, or null if there is none within `most` metres
 * looked at. Between two of them the floor is never far from a straight line, so whoever is told only the corners knows
 * how high it is. `same` is for another way asked for in the same breath, when nothing on the island can have changed.
 */
export function way(w: World, from: Spot, to: Spot, most = MOST, same = false): Spot[] | null {
  if (!same) asking++;
  const floors: number[] = [];
  const about = between(w, from, to);
  if (straight(w, from, to, undefined, about)) return corners([from, to]);
  const gx = mid(to.x);
  const gz = mid(to.z);
  const x0 = mid(from.x);
  const z0 = mid(from.z);
  const y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return null;
  search++;
  const left = (x: number, z: number) => {
    const i = Math.abs(x - gx);
    const k = Math.abs(z - gz);
    return Math.max(i, k) + 0.42 * Math.min(i, k);
  };
  let made = 0;
  let size = 0;
  let end = -1;
  const add = (x: number, y: number, z: number, by: number, far: number, place: number, key: number) => {
    const n = made++;
    const r = far + left(x, z);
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
  };
  const pop = () => {
    const top = heap[0];
    const n = heap[--size];
    const r = rank[n];
    if (size) {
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
    }
    return top;
  };
  const key0 = keyOf(w, x0, z0, y0);
  add(x0, y0, z0, -1, 0, placeOf(key0), key0);
  for (let looked = 0; size && looked < most;) {
    const n = pop();
    if (done[n]) continue;
    done[n] = 1;
    looked++;
    const nx = atX[n];
    const ny = atY[n];
    const nz = atZ[n];
    if (nx === gx && nz === gz && Math.abs(ny - to.y) < STEP) {
      end = n;
      break;
    }
    for (let a = 0; a < 8; a++) {
      const i = DX[a];
      const k = DZ[a];
      const x = nx + i;
      const z = nz + k;
      const far = cost[n] + (a < 4 ? 1 : 1.42);
      const had = placeOf(keyOf(w, x, z, ny));
      if (held[had] === search && cost[at[had]] <= far) continue;
      const y = over(w, nx, ny, nz, i, k, stood);
      if (y === null || ((x !== gx || z !== gz) && amid(w, x, y, z, about))) continue;
      const key = keyOf(w, x, z, y);
      const p = placeOf(key);
      if (held[p] === search) {
        if (cost[at[p]] <= far) continue;
        done[at[p]] = 1;
      }
      add(x, y, z, n, far, p, key);
    }
  }
  if (end < 0) return null;
  const back: Spot[] = [to];
  for (let n = came[end]; n >= 0; n = came[n]) back.push({ x: atX[n], y: atY[n], z: atZ[n] });
  back.push(from);
  back.reverse();
  // Pulled tight: from each corner straight to the furthest metre they can walk to.
  const tight: Spot[] = [back[0]];
  for (let i = 0; i < back.length - 1;) {
    let next = i + 1;
    for (let far = Math.min(back.length - 1, i + 24); far > next; far -= far - next > 8 ? 4 : 1) {
      if (straight(w, back[i], back[far], undefined, about)) {
        next = far;
        break;
      }
    }
    tight.push(back[next]);
    i = next;
  }
  return corners(tight);
  /** Another corner wherever the floor is further than this from the line between two. */
  function corners(all: Spot[]): Spot[] {
    const out: Spot[] = [];
    for (let i = 1; i < all.length; i++) {
      let a = all[i - 1];
      const b = all[i];
      if (straight(w, a, b, floors, about)) {
        const n = floors.length;
        const x0 = a.x;
        const z0 = a.z;
        const dx = b.x - x0;
        const dz = b.z - z0;
        for (let j = 0, was = 0; j < n - 1; j++) {
          // Whether going straight on from the last corner past here strays too far from any floor there has been.
          const f = (q: number) => a.y + ((floors[j + 1] - a.y) * (q + 1 - was)) / (j + 2 - was);
          let off = false;
          for (let q = was; q <= j && !off; q++) off = Math.abs(floors[q] - f(q)) > 0.45;
          if (off) {
            a = { x: x0 + (dx * (j + 1)) / n, y: floors[j], z: z0 + (dz * (j + 1)) / n };
            out.push(a);
            was = j + 1;
          }
        }
      }
      out.push(b);
    }
    return out;
  }
}
