// Cutting the corners the grid makes: walking straight from one place to another.
import { type Base } from '../world.ts';
import { E, gridStart, inAnyBase, WALKABLE, type Nav, type Spot } from './graph.ts';
import type { Way } from './search.ts';

/** This near an end of a line, someone may pass close by a wall. */
const NEAR_END = 0.6;
/** The furthest ways ahead that are tried at once. */
const AHEAD = 31;

/** The first node of a column to stand on at about a height, or -1. */
function standAt(n: Nav, column: number, y: number) {
  for (let node = n.column[column], end = n.column[column + 1]; node < end; node++) {
    if (Math.abs(n.y(node) - y) <= WALKABLE && !n.low[node] && !n.off[node]) return node;
  }
  return -1;
}

/**
 * Whether a body can walk straight from `a` to `b`: standing room at every grid point round the line, no step bigger
 * than a stair, and kept out of `shut` (and `wet` when `dry`).
 */
export function straight(n: Nav, a: Spot, b: Spot, shut: Base[], snug: Uint8Array, dry = false): boolean {
  const { cell, nx, nz } = n;
  const ox = gridStart(nx, cell);
  const oz = gridStart(nz, cell);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const steps = Math.max(1, Math.ceil(d / (cell / 2)));
  const perCell = 1 / cell;
  let y = a.y;
  // The columns last looked at, from the first to the last, if they were all level with where it came from. Every other
  // step or so is over the same ones.
  let from = -1;
  let end = -1;
  let wasRoomy = false;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const across = (x - ox) * perCell;
    const down = (z - oz) * perCell;
    const i0 = Math.floor(across + E);
    const k0 = Math.floor(down + E);
    const i1 = Math.abs(across - i0) >= E ? i0 + 1 : i0;
    const k1 = Math.abs(down - k0) >= E ? k0 + 1 : k0;
    if (i0 < 0 || k0 < 0 || i1 >= nx || k1 >= nz) return false;
    const roomy = t * d > NEAR_END && (1 - t) * d > NEAR_END;
    if (k0 * nx + i0 !== from || k1 * nx + i1 !== end || (roomy && !wasRoomy)) {
      // A body anywhere in a cell fits if it fits at all four of its corners, as a cell is no wider than a body.
      let top = -Infinity;
      for (let k = k0; k <= k1; k++) {
        for (let i = i0; i <= i1; i++) {
          const node = standAt(n, k * nx + i, y);
          if (node < 0 || (dry && n.wet[node]) || (roomy && snug[node] > 1)) return false;
          const floor = n.y(node);
          if (floor > top) top = floor;
        }
      }
      if (Math.abs(top - y) > WALKABLE) return false;
      from = top === y ? k0 * nx + i0 : -1;
      end = k1 * nx + i1;
      wasRoomy = roomy;
      y = top;
    }
    if (inAnyBase(shut, x, y, z)) return false;
  }
  return Math.abs(y - b.y) <= WALKABLE;
}

const isPlain = (w: Way) => w.by === 'walk' && !w.low && !w.ladder;

/**
 * Cuts out the grid's zigzags: on foot they go straight to the furthest way they can walk to directly. Jumps, drops,
 * ladders and crawling are kept as they are.
 */
export function* straighten(n: Nav, from: number, ways: Way[], shut: Base[], snug: Uint8Array): Generator<void, Way[]> {
  const out: Way[] = [];
  let at: Spot = n.at(from);
  let low = !!n.low[from];
  for (let i = 0, looked = 1; i < ways.length; i++, looked++) {
    if ((looked & 7) === 0) yield;
    if (!low && isPlain(ways[i])) i = furthest(n, at, ways, i, shut, snug);
    const way = ways[i];
    out.push(way);
    at = way;
    low = way.low;
  }
  return out;
}
/** The furthest of the ways from `i` on that can be walked straight to. */
function furthest(n: Nav, at: Spot, ways: Way[], i: number, shut: Base[], snug: Uint8Array) {
  // The last step before a jump, a drop or a crawl is kept, so they come up to it square on as the grid has it.
  const cap = Math.min(i + AHEAD, ways.length - 1);
  let last = i;
  while (last < cap && isPlain(ways[last + 1]) && (last + 2 >= ways.length || isPlain(ways[last + 2]))) last++;
  // Four at a time, from the far one back, as open ground lets most of them by.
  let reached = i;
  while (reached < last) {
    let next = Math.min(reached + 4, last);
    while (next > reached && !straight(n, at, ways[next], shut, snug)) next--;
    if (next === reached) break;
    reached = next;
  }
  return reached;
}
