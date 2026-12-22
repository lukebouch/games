// Where the island's people can walk: the floors as they really are, jetties, decks and doorsteps among them, a metre at a time and only as far as somebody asks.
// The server finds the ways, and browsers stand feet on the same floors.
import { cast, wadeDepth, type Post, type World } from '../../paintball/world.ts';
import { fits } from '../../paintball/physics.ts';
import type { Spot } from '../parts.ts';
import { inTheWay } from '../railway/line.ts';
import { clear, strewn } from '../toys/toy.ts';

/** How high a step they take, up or down, in metres. */
export const STEP = 0.6;
/** How far out from whoever is fishing a float lies. */
export const CASTS = 5;
/** What may lie at their feet, and how much room they need over that. */
const LITTLE = 0.56, ROOM = 1.35;
/** How wet they will get their feet, in metres. */
const WET = 0.1;

/** How high the floor is there, for somebody drawn at about `y`. */
export function footing(w: World, x: number, z: number, y: number): number {
  const h = cast(w, x, y + 0.8, z, 0, -1, 0, 1.7);
  return h && h.dist > 1e-6 ? h.y : y;
}
/** The floor to stand on there, a step or less from `y`, or null where there is none, no room over it, water, or a train to come. */
export function stand(w: World, x: number, z: number, y: number): number | null {
  if (Math.abs(x) > w.w / 2 - 2 || Math.abs(z) > w.d / 2 - 2) return null;
  const h = cast(w, x, y + STEP + 0.02, z, 0, -1, 0, STEP * 2 + 0.04);
  if (!h || h.dist < 1e-6 || !fits(w, x, h.y + LITTLE, z, ROOM) || wadeDepth(w, x, h.y + 0.01, z) > WET || inTheWay(x, h.y, z, -0.2)) return null;
  return h.y;
}
/** Nothing at all over a spot for that far up, for a metre and a half round it. */
export function open(w: World, { x, y, z }: Spot, up = 40, round = 1.4): boolean {
  for (const [i, k] of [[0, 0], [round, round], [-round, round], [round, -round], [-round, -round]]) if (cast(w, x + i, y + 1.2, z + k, 0, 1, 0, up)) return false;
  return true;
}
/** The middle of the metre a place is in. */
const mid = (n: number) => Math.floor(n) + 0.5;
const keyOf = (w: World, x: number, z: number, y: number) => (Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)) * 256 + Math.round(y * 2) + 20;
/** The next metre over, and how high it is, or null if they can't get there from here. Looked at halfway too, for a fence between. */
function over(w: World, x: number, y: number, z: number, i: number, k: number): number | null {
  const half = stand(w, x + i / 2, z + k / 2, y);
  return half === null ? null : stand(w, x + i, z + k, half);
}

/** Everywhere within `r` metres that can be walked to from a place, nearest first, up to `most` metres of it. */
export function patch(w: World, from: Spot, r: number, most = 900): Spot[] {
  const x0 = mid(from.x), z0 = mid(from.z), y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return [];
  const all: Spot[] = [{ x: x0, y: y0, z: z0 }], seen = new Set([keyOf(w, x0, z0, y0)]);
  for (let n = 0; n < all.length && all.length < most; n++) {
    const { x, y, z } = all[n];
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if ((x + i - x0) ** 2 + (z + k - z0) ** 2 > r * r) continue;
      // Most have been come to before, at much this height.
      const about = keyOf(w, x + i, z + k, y);
      if (seen.has(about)) continue;
      const to = over(w, x, y, z, i, k);
      if (to === null) continue;
      const key = keyOf(w, x + i, z + k, to);
      if (!seen.has(key)) { seen.add(key); all.push({ x: x + i, y: to, z: z + k }); }
    }
  }
  return all;
}

/** How far from their middle they are kept from whatever else stands about for this match. */
const CLEAR = 0.26;
/** Whatever stands about that is in the way of somebody going from one of those places to the other: everything within reach, but for what they are in already or are going into, as a bed is. */
const between = (w: World, a: Spot, b: Spot): readonly Post[] => strewn(w).filter(l => { const r = l.r + CLEAR; return Math.abs(l.x - a.x) < 70 && Math.abs(l.z - a.z) < 70 && (l.x - a.x) ** 2 + (l.z - a.z) ** 2 > r * r && (l.x - b.x) ** 2 + (l.z - b.z) ** 2 > r * r; });
/** Whether something stands about there. */
export const taken = (w: World, x: number, y: number, z: number, all = strewn(w)) => all.some(l => (l.x - x) ** 2 + (l.z - z) ** 2 < (l.r + CLEAR) ** 2 && y < l.y1 && y + 1.5 > l.y0) || !clear(w, x, z, CLEAR);

/** How far apart a straight line is looked at, in metres. */
const EVERY = 0.3;
/** Whether they can walk straight there. The floors on the way go into `floors`, if that is given. */
export function straight(w: World, a: Spot, b: Spot, floors?: number[], about = between(w, a, b)): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / EVERY));
  let y = a.y;
  if (floors) floors.length = 0;
  for (let i = 1; i <= n; i++) {
    const at = stand(w, a.x + dx * i / n, a.z + dz * i / n, y);
    if (at === null || i < n && taken(w, a.x + dx * i / n, at, a.z + dz * i / n, about)) return false;
    y = at; floors?.push(y);
  }
  return Math.abs(y - b.y) < STEP;
}
const ROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] as const;
type Node = { x: number; y: number; z: number; from: Node | null; cost: number; rank: number; done: boolean };

/** The corners of a way there on foot, the last of them the place itself, or null if there is none within `most` metres looked at. Between two of them the floor is never far from a straight line, so whoever is told only the corners knows how high it is. */
export function way(w: World, from: Spot, to: Spot, most = 2400): Spot[] | null {
  const floors: number[] = [], about = between(w, from, to);
  if (straight(w, from, to, undefined, about)) return corners([from, to]);
  const nodes = new Map<number, Node>(), heap: Node[] = [], gx = mid(to.x), gz = mid(to.z);
  const left = (x: number, z: number) => { const i = Math.abs(x - gx), k = Math.abs(z - gz); return Math.max(i, k) + 0.42 * Math.min(i, k); };
  const push = (n: Node) => { let a = heap.push(n) - 1; while (a) { const p = a - 1 >> 1; if (heap[p].rank <= n.rank) break; heap[a] = heap[p]; a = p; } heap[a] = n; };
  const pop = () => { const top = heap[0], n = heap.pop()!; if (heap.length) { let a = 0; for (;;) { let k = a * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].rank < heap[k].rank) k++; if (heap[k].rank >= n.rank) break; heap[a] = heap[k]; a = k; } heap[a] = n; } return top; };
  const x0 = mid(from.x), z0 = mid(from.z), y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return null;
  const first: Node = { x: x0, y: y0, z: z0, from: null, cost: 0, rank: left(x0, z0), done: false };
  nodes.set(keyOf(w, x0, z0, y0), first); push(first);
  let end: Node | null = null;
  for (let looked = 0; heap.length && looked < most;) {
    const n = pop();
    if (n.done) continue;
    n.done = true; looked++;
    if (n.x === gx && n.z === gz && Math.abs(n.y - to.y) < STEP) { end = n; break; }
    for (const [i, k, far] of ROUND) {
      const cost = n.cost + far, known = nodes.get(keyOf(w, n.x + i, n.z + k, n.y));
      if (known && known.cost <= cost) continue;
      const y = over(w, n.x, n.y, n.z, i, k);
      if (y === null || (n.x + i !== gx || n.z + k !== gz) && taken(w, n.x + i, y, n.z + k, about)) continue;
      const key = keyOf(w, n.x + i, n.z + k, y), was = nodes.get(key);
      if (was && was.cost <= cost) continue;
      const next: Node = { x: n.x + i, y, z: n.z + k, from: n, cost, rank: cost + left(n.x + i, n.z + k), done: false };
      if (was) was.done = true;
      nodes.set(key, next); push(next);
    }
  }
  if (!end) return null;
  const back: Spot[] = [to];
  for (let n: Node | null = end.from; n; n = n.from) back.push(n);
  back.push(from); back.reverse();
  // Pulled tight: from each corner straight to the furthest metre they can walk to.
  const tight: Spot[] = [back[0]];
  for (let i = 0; i < back.length - 1;) {
    let next = i + 1;
    for (let far = Math.min(back.length - 1, i + 24); far > next; far -= far - next > 8 ? 4 : 1) if (straight(w, back[i], back[far], undefined, about)) { next = far; break; }
    tight.push(back[next]); i = next;
  }
  return corners(tight);
  /** Another corner wherever the floor is further than this from the line between two. */
  function corners(all: Spot[]): Spot[] {
    const out: Spot[] = [];
    for (let i = 1; i < all.length; i++) {
      let a = all[i - 1];
      const b = all[i];
      if (straight(w, a, b, floors, about)) {
        const n = floors.length, x0 = a.x, z0 = a.z, dx = b.x - x0, dz = b.z - z0;
        for (let j = 0, was = 0; j < n - 1; j++) {
          // Whether going straight on from the last corner past here strays too far from any floor there has been.
          const f = (q: number) => a.y + (floors[j + 1] - a.y) * (q + 1 - was) / (j + 2 - was);
          let off = false;
          for (let q = was; q <= j && !off; q++) off = Math.abs(floors[q] - f(q)) > 0.45;
          if (off) { a = { x: x0 + dx * (j + 1) / n, y: floors[j], z: z0 + dz * (j + 1) / n }; out.push(a); was = j + 1; }
        }
      }
      out.push(b);
    }
    return out;
  }
}
