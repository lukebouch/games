// Works out where feet can get to, with the real limits of physics.ts. Robots find their way with it, and tests check the maps with it. It is slow work, so a match does it in slices.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { type Base, isLarge, type Ladder, liftAt, lieAt, overlaps, wadeDepth, type World } from './world.ts';
import { type Body, fits } from './physics.ts';

export type Move = 'walk' | 'jump' | 'drop' | 'ladder' | 'leap' | 'lift';
const MOVES: Move[] = ['walk', 'jump', 'drop', 'ladder', 'leap', 'lift'];
const WALK = 0, HOP = 1, DROP = 2, LADDER = 3, LEAP = 4, LIFT = 5;
/** Standing places on a grid, and the ways between them: those out of i are to[first[i]] to to[first[i + 1] - 1]. */
export type Nav = {
  world: World; cell: number; nx: number; nz: number;
  x: Float64Array; y: Float64Array; z: Float64Array;
  /** Only room to crouch, only meant as scenery, and in water deep enough to wade. */
  low: Uint8Array; off: Uint8Array; wet: Uint8Array;
  /** Nodes of a grid column, lowest first: column[c] to column[c + 1] - 1. */
  column: Int32Array;
  first: Int32Array; to: Int32Array; kind: Uint8Array; cost: Float64Array; via: Int32Array;
  /** Only by crouching. */
  duck: Uint8Array;
};
const R = G.HALF, E = 1e-4;
/** How much dearer a step in water is than one on dry ground. */
const WADING = 2.5;

const drain = <T>(it: Generator<void, T>): T => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const buildNav = (world: World, cell = 0.5): Nav => drain(navSteps(world, cell));
/** Stops often, to be carried on with later. */
export function* navSteps(world: World, cell = 0.5): Generator<void, Nav> {
  const w = world, nx = Math.floor((w.w - 2 * G.EDGE) / cell) + 1, nz = Math.floor((w.d - 2 * G.EDGE) / cell) + 1, ox = -(nx - 1) * cell / 2, oz = -(nz - 1) * cell / 2;
  const X: number[] = [], Y: number[] = [], Z: number[] = [], low: number[] = [], off: number[] = [], column = new Int32Array(nx * nz + 1);
  const { start, ids, b } = w.grid;
  const add = (x: number, z: number) => {
    const tops = new Map<number, boolean>(), put = (y: number, o: boolean) => tops.set(y, (tops.get(y) ?? true) && o);
    const i0 = Math.max(0, Math.floor(x - R + w.w / 2 + E)), i1 = Math.min(w.w - 1, Math.floor(x + R + w.w / 2 - E)), k0 = Math.max(0, Math.floor(z - R + w.d / 2 + E)), k1 = Math.min(w.d - 1, Math.floor(z + R + w.d / 2 - E));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      put(w.terrain.h[c], false);
      for (let j = start[c]; j < start[c + 1]; j++) {
        const q = ids[j], o = q * 6;
        if (x - R < b[o + 3] - E && x + R > b[o] + E && z - R < b[o + 5] - E && z + R > b[o + 2] + E) put(b[o + 4], !!w.boxes[q].off);
      }
    }
    // In an elevator, every stop is somewhere to stand.
    for (const l of w.lifts ?? []) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) for (const y of l.stops) put(y, false);
    for (const [y, o] of [...tops].sort((p, q) => p[0] - q[0])) {
      const tall = fits(w, x, y, z);
      if (!tall && !fits(w, x, y, z, G.LOW)) continue;
      X.push(x); Y.push(y); Z.push(z); low.push(tall ? 0 : 1); off.push(o ? 1 : 0);
    }
  };
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { add(ox + i * cell, oz + k * cell); column[k * nx + i + 1] = X.length; if (i % 16 === 15) yield; }
  const n = X.length, first = new Int32Array(n + 1);
  // Millions of links on a large field. Write straight into the final buffers so
  // growing five JS arrays and then copying them doesn't exhaust the server heap.
  let edges = 0, capacity = n * 8;
  let to = new Int32Array(capacity), kind = new Uint8Array(capacity), cost = new Float64Array(capacity), via = new Int32Array(capacity), duck = new Uint8Array(capacity);
  function grow() {
    // Ladders and jumps can give a node more than eight neighbours.
    capacity += Math.ceil(capacity / 4);
    const next = new Int32Array(capacity); next.set(to); to = next;
    const moves = new Uint8Array(capacity); moves.set(kind); kind = moves;
    const costs = new Float64Array(capacity); costs.set(cost); cost = costs;
    const ladders = new Int32Array(capacity); ladders.set(via); via = ladders;
    const crouch = new Uint8Array(capacity); crouch.set(duck); duck = crouch;
  }
  const tops: number[] = [], wet = new Uint8Array(n);
  for (const l of w.ladders) { yield; tops.push(ladderTop(w, l, X, Y, Z, low)); }
  if (w.water.length) for (let q = 0; q < n; q++) {
    if (q % 512 === 0) yield;
    wet[q] = wadeDepth(w, X[q], Y[q], Z[q]) > 0.1 ? 1 : 0;
  }
  /** Nothing in the way for a body crouched anywhere along a straight line at a height. */
  const clear = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number) => !overlaps(w, Math.min(ax, bx) - R, y0, Math.min(az, bz) - R, Math.max(ax, bx) + R, y1, Math.max(az, bz) + R);
  yield;
  for (let a = 0; a < n; a++) {
    if (a % 16 === 15) yield;
    first[a] = edges;
    const link = (t: number, k: number, c: number, d: boolean, l = -1) => {
      if (edges === capacity) grow();
      to[edges] = t; kind[edges] = k; cost[edges] = c; via[edges] = l; duck[edges] = d || low[a] || low[t] ? 1 : 0;
      edges++;
    };
    const x = X[a], y = Y[a], z = Z[a], i = Math.round((x - ox) / cell), k = Math.round((z - oz) / cell), up = fits(w, x, y + G.STEP_UP, z, G.LOW), lift = liftAt(w, x, y, z), hop = (low[a] || lift ? false : fits(w, x, y + G.JUMP_UP, z, G.LOW));
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if (!di && !dk || i + di < 0 || k + dk < 0 || i + di >= nx || k + dk >= nz) continue;
      const c = (k + dk) * nx + i + di, diag = di && dk, len = cell * (diag ? Math.SQRT2 : 1), bx = ox + (i + di) * cell, bz = oz + (k + dk) * cell;
      let fell = false, level = false;
      for (let q = column[c + 1] - 1; q >= column[c]; q--) {
        const dy = Y[q] - y, slow = low[a] || low[q] ? 2 : 1;
        if (dy > G.JUMP_UP) continue;
        // Nobody falls in an elevator, or drops into one: it holds them at its stops.
        if ((lift || liftAt(w, X[q], Y[q], Z[q])) && Math.abs(dy) > G.STEP_UP + E) continue;
        const go = (h: number) => {
          if (Math.abs(dy) <= G.STEP_UP + E) {
            const t = Math.max(y, Y[q]), s = y + G.STEP_UP;
            return clear(x, z, bx, bz, t, t + h) || !diag && up && clear(x, z, bx, bz, s, s + h) && clear(bx, bz, bx, bz, Y[q], s + h) ? WALK : -1;
          }
          return dy < 0 && !fell && !diag && clear(x, z, bx, bz, y, y + h) && clear(bx, bz, bx, bz, Y[q], y + h) ? DROP : -1;
        };
        let m = go(G.TALL);
        const bent = m < 0;
        if (bent) m = go(G.LOW);
        // Wading is slow and in the open, so worth going round.
        if (m === WALK) { link(q, WALK, len * (bent ? 2 : slow) * (wet[q] ? WADING : 1), bent); level = true; }
        else if (m === DROP) { link(q, DROP, len + Math.min(3, -dy * 0.3), bent); fell = true; }
        else if (!diag && hop && Math.abs(dy) <= G.JUMP_UP) {
          const s = y + G.JUMP_UP, over = (h: number) => clear(x, z, bx, bz, s, s + h) && clear(bx, bz, bx, bz, Y[q], s + h);
          if (over(G.TALL)) link(q, HOP, len + 1.7, false); else if (over(G.LOW)) link(q, HOP, len + 2, true);
        }
      }
      // Off an edge at a run. Only counted when looking for places nobody can get back from.
      if (diag || level || low[a] || !hop || lift) continue;
      for (let m = 2; m * cell <= 3.5; m++) {
        const ci = i + di * m, ck = k + dk * m;
        if (ci < 0 || ck < 0 || ci >= nx || ck >= nz || !clear(x, z, ox + ci * cell, oz + ck * cell, y + G.JUMP_UP, y + G.JUMP_UP + G.LOW)) break;
        const cc = ck * nx + ci;
        for (let q = column[cc + 1] - 1; q >= column[cc]; q--) if (Y[q] <= y + G.JUMP_UP && clear(X[q], Z[q], X[q], Z[q], Y[q], Math.max(y, Y[q]) + G.LOW)) { link(q, LEAP, m * cell * 3 + 2, true); break; }
      }
    }
    // Up or down an elevator to its other stops, from right where they stand.
    if (lift) for (let q = column[k * nx + i]; q < column[k * nx + i + 1]; q++) if (q !== a && lift.stops.includes(Y[q]) && y !== Y[q]) link(q, LIFT, liftCost(y, Y[q]), false);
    for (let l = 0; l < w.ladders.length; l++) {
      const q = w.ladders[l];
      if (low[a] || y > q.y1 - G.STEP_UP || y < q.y0 - 0.6 || Math.abs(x - (q.x0 + q.x1) / 2) > 0.8 || Math.abs(z - (q.z0 + q.z1) / 2) > 0.8) continue;
      const [cx, cz] = foot(q), t = tops[l];
      if (t >= 0 && clear(x, z, cx, cz, y + 0.02, y + G.LOW) && fits(w, cx, y + 0.02, cz, q.y1 - y + G.LOW)) link(t, LADDER, (q.y1 - y) * 2, false, l);
    }
  }
  first[n] = edges;
  yield;
  const spot = { x: new Float64Array(X), y: new Float64Array(Y), z: new Float64Array(Z), low: new Uint8Array(low), off: new Uint8Array(off) };
  yield;
  return { world, cell, nx, nz, ...spot, wet, column, first, to: to.subarray(0, edges), kind: kind.subarray(0, edges), cost: cost.subarray(0, edges), via: via.subarray(0, edges), duck: duck.subarray(0, edges) };
}
/** What going between two stops costs, as the distance a runner covers in the time, and a little for the wait. */
const liftCost = (a: number, b: number) => Math.abs(b - a) / G.LIFT * G.RUN + 2;
/** Where a body stands against the rungs. */
const foot = (l: Ladder): [number, number] => [l.nx > 0 ? l.x0 + R + 0.005 : l.nx < 0 ? l.x1 - R - 0.005 : (l.x0 + l.x1) / 2, l.nz > 0 ? l.z0 + R + 0.005 : l.nz < 0 ? l.z1 - R - 0.005 : (l.z0 + l.z1) / 2];
function ladderTop(w: World, l: Ladder, X: number[], Y: number[], Z: number[], low: number[]) {
  const [fx, fz] = foot(l);
  let best = -1, at = 1.6;
  for (let i = 0; i < X.length; i++) {
    if (low[i] || Math.abs(Y[i] - l.y1) > G.STEP_UP) continue;
    const along = -((X[i] - fx) * l.nx + (Z[i] - fz) * l.nz), across = l.nx ? Math.abs(Z[i] - fz) : Math.abs(X[i] - fx);
    if (along < 0.3 || across > 0.5 || along + across >= at) continue;
    // Straight over the top of the rungs.
    if (overlaps(w, Math.min(X[i], fx) - R, Math.max(Y[i], l.y1), Math.min(Z[i], fz) - R, Math.max(X[i], fx) + R, l.y1 + G.TALL - 0.6, Math.max(Z[i], fz) + R)) continue;
    at = along + across; best = i;
  }
  return best;
}

/** The node feet at a place are standing on, or the nearest within a metre or so, of those `ok` allows if given. -1 if there is none. */
export function nodeAt(n: Nav, x: number, y: number, z: number, reach = 1.5, ok?: Uint8Array): number {
  const ox = -(n.nx - 1) * n.cell / 2, oz = -(n.nz - 1) * n.cell / 2, ci = Math.round((x - ox) / n.cell), ck = Math.round((z - oz) / n.cell), r = Math.ceil(reach / n.cell);
  let best = -1, at = Infinity;
  for (let k = Math.max(0, ck - r); k <= Math.min(n.nz - 1, ck + r); k++) for (let i = Math.max(0, ci - r); i <= Math.min(n.nx - 1, ci + r); i++) for (let q = n.column[k * n.nx + i]; q < n.column[k * n.nx + i + 1]; q++) {
    const up = n.y[q] - y, d = Math.hypot(n.x[q] - x, n.z[q] - z) + Math.abs(up) * (up > G.STEP_UP ? 6 : up < -2.5 ? 4 : 1.2);
    if (d < at && Math.abs(up) < 6 && (!ok || ok[q])) { at = d; best = q; }
  }
  return best;
}
/** The nodes of the grid column at a place, as the first and one past the last, or none off the grid. */
export function columnAt(n: Nav, x: number, z: number): [number, number] {
  const ox = -(n.nx - 1) * n.cell / 2, oz = -(n.nz - 1) * n.cell / 2, i = Math.round((x - ox) / n.cell), k = Math.round((z - oz) / n.cell);
  if (i < 0 || k < 0 || i >= n.nx || k >= n.nz) return [0, 0];
  return [n.column[k * n.nx + i], n.column[k * n.nx + i + 1]];
}
/** Ways into each node, kept as ways out of it are: those into i come from[first[i]] to from[first[i + 1] - 1]. Running jumps left out. Made once for every room. */
type Back = { first: Int32Array; from: Int32Array };
const backs = new WeakMap<Nav, Back>();
function* backSteps(n: Nav): Generator<void, Back> {
  const had = backs.get(n);
  if (had) return had;
  const first = new Int32Array(n.x.length + 1), from = new Int32Array(n.to.length);
  for (let e = 0; e < n.to.length; e++) { if (n.kind[e] !== LEAP) first[n.to[e] + 1]++; if (e % 65536 === 0) yield; }
  for (let i = 1; i < first.length; i++) first[i] += first[i - 1];
  const at = first.slice();
  for (let i = 0; i < n.x.length; i++) { if (i % 8192 === 0) yield; for (let e = n.first[i]; e < n.first[i + 1]; e++) if (n.kind[e] !== LEAP) from[at[n.to[e]]++] = i; }
  const b = { first, from };
  backs.set(n, b);
  return b;
}
/** For a ring with its middle at `x`, `z`: from each node, the furthest from the middle that the way in to it on foot has to go, at least, or Infinity where there is none. Never less than how far the node is itself. Up on a ledge whose only way down is outside, that is further than it looks. */
export function* outwardSteps(n: Nav, x: number, z: number): Generator<void, Float32Array> {
  const back = yield* backSteps(n), out = new Float32Array(n.x.length).fill(Infinity), far = (i: number) => Math.hypot(n.x[i] - x, n.z[i] - z);
  // Metre by metre outwards, so each node is first reached the least far out it can be.
  const buckets: number[][] = [], put = (i: number, d: number) => { out[i] = d; (buckets[Math.floor(d)] ??= []).push(i); };
  for (let r = 1; r <= 8 && !buckets.length; r += 1.5)
    for (let a = -r; a <= r; a += n.cell) for (let b = -r; b <= r; b += n.cell) { const [s, e] = columnAt(n, x + a, z + b); for (let i = s; i < e; i++) if (far(i) <= r && !n.off[i]) put(i, far(i)); }
  let k = 0;
  for (let d = 0; d < buckets.length; d++) {
    const list = buckets[d];
    if (!list) continue;
    for (let j = 0; j < list.length; j++) {
      const i = list[j], o = out[i];
      if (Math.floor(o) !== d) continue;
      if (++k % 4096 === 0) yield;
      for (let e = back.first[i]; e < back.first[i + 1]; e++) { const t = back.from[e], v = Math.fround(Math.max(o, far(t))); if (v < out[t]) put(t, v); }
    }
  }
  return out;
}
/** Everywhere that can be got to, or with `back` everywhere one can get here from. `leaps` counts running jumps over gaps too. */
export function flood(n: Nav, from: number[], { back = false, leaps = false } = {}): Uint8Array {
  const seen = new Uint8Array(n.x.length), q = from.filter(i => i >= 0);
  let first = n.first, to = n.to, kind = n.kind;
  if (back) {
    first = new Int32Array(n.first.length); to = new Int32Array(n.to.length); kind = new Uint8Array(n.to.length);
    for (const t of n.to) first[t + 1]++;
    for (let i = 1; i < first.length; i++) first[i] += first[i - 1];
    const at = first.slice();
    for (let i = 0; i < n.x.length; i++) for (let e = n.first[i]; e < n.first[i + 1]; e++) { const p = at[n.to[e]]++; to[p] = i; kind[p] = n.kind[e]; }
  }
  for (const i of q) seen[i] = 1;
  while (q.length) {
    const i = q.pop()!;
    for (let e = first[i]; e < first[i + 1]; e++) if (!seen[to[e]] && (leaps || kind[e] !== LEAP)) { seen[to[e]] = 1; q.push(to[e]); }
  }
  return seen;
}

/** A patch of places to stand, as its middle, how many nodes it has and its bounds. */
export type Patch = { x: number; y: number; z: number; n: number; x0: number; x1: number; z0: number; z1: number };
export type Report = {
  nodes: number; reached: number;
  /** Reached, of all the places meant for walking. */
  fraction: number;
  /** Places that look walkable but can't be reached from every spawn. */
  unreachable: Patch[];
  /** Places one can get into, even with a running jump, but never back out to a spawn. */
  traps: Patch[];
  /** Ladders, by index, that lead nowhere or can't be climbed. */
  ladders: number[];
  spawns: string[];
  /** By level (under, ground, up) and 8 m square. */
  areas: { level: string; x: number; z: number; n: number; reached: number; fraction: number }[];
};
/** Looks a map over. Patches of fewer than `min` nodes are only ledges and don't count. */
export function check(world: World, { cell = 0.5, min = 4, nav = buildNav(world, cell) }: { cell?: number; min?: number; nav?: Nav } = {}): Report {
  const n = nav, spawns: string[] = [], starts: number[] = [], which: number[] = [];
  for (const [i, s] of world.spawns.entries()) {
    const at = nodeAt(n, s.x, s.y, s.z, 0.75);
    if (!fits(world, s.x, s.y, s.z)) spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} is inside something`);
    else if (!overlaps(world, s.x - R, s.y - 0.1, s.z - R, s.x + R, s.y, s.z + R)) spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} is in the air`);
    if (Math.abs(s.x) > world.w / 2 - G.EDGE || Math.abs(s.z) > world.d / 2 - G.EDGE) spawns.push(`spawn ${i} is outside`);
    if (at < 0) spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} has nowhere to stand`); else { starts.push(at); which.push(i); }
  }
  const reach = flood(n, starts), home = flood(n, starts, { back: true }), loose = flood(n, starts, { leaps: true });
  const one = starts.length ? flood(n, [starts[0]]) : reach;
  for (const [i, s] of starts.entries()) if (!one[s]) spawns.push(`spawn ${which[i]} can't be reached from the first`);
  const lost: number[] = [], stuck: number[] = [], areas = new Map<string, Report['areas'][number]>();
  let nodes = 0, reached = 0;
  for (let i = 0; i < n.x.length; i++) {
    if (loose[i] && !home[i]) stuck.push(i);
    if (n.off[i]) continue;
    nodes++; reached += reach[i];
    if (!reach[i]) lost.push(i);
    const up = n.y[i] - lieAt(world, n.x[i], n.z[i]), level = up < -1.3 ? 'under' : up > 1.3 ? 'up' : 'ground', x = Math.floor(n.x[i] / 8) * 8, z = Math.floor(n.z[i] / 8) * 8, k = `${level} ${x} ${z}`;
    const a = areas.get(k) ?? { level, x, z, n: 0, reached: 0, fraction: 0 };
    a.n++; a.reached += reach[i]; a.fraction = a.reached / a.n; areas.set(k, a);
  }
  const used = new Set<number>();
  for (let e = 0; e < n.to.length; e++) if (n.kind[e] === LADDER && reach[n.to[e]]) used.add(n.via[e]);
  return { nodes, reached, fraction: nodes ? reached / nodes : 0, unreachable: patches(n, lost, min), traps: patches(n, stuck, 1), ladders: world.ladders.map((_, i) => i).filter(i => !used.has(i)), spawns, areas: [...areas.values()] };
}
/** Gathers nodes that touch, so a whole unreachable roof is one line of a report. */
function patches(n: Nav, list: number[], min: number): Patch[] {
  const left = new Set(list), out: Patch[] = [];
  for (const s of list) {
    if (!left.delete(s)) continue;
    const q = [s], p: Patch = { x: 0, y: n.y[s], z: 0, n: 0, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    while (q.length) {
      const i = q.pop()!, ci = Math.round(n.x[i] / n.cell + (n.nx - 1) / 2), ck = Math.round(n.z[i] / n.cell + (n.nz - 1) / 2);
      p.n++; p.x0 = Math.min(p.x0, n.x[i]); p.x1 = Math.max(p.x1, n.x[i]); p.z0 = Math.min(p.z0, n.z[i]); p.z1 = Math.max(p.z1, n.z[i]);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (ci + a < 0 || ck + b < 0 || ci + a >= n.nx || ck + b >= n.nz) continue;
        const c = (ck + b) * n.nx + ci + a;
        for (let j = n.column[c]; j < n.column[c + 1]; j++) if (left.has(j) && Math.abs(n.y[j] - n.y[i]) <= G.STEP_UP) { left.delete(j); q.push(j); }
      }
    }
    p.x = (p.x0 + p.x1) / 2; p.z = (p.z0 + p.z1) / 2;
    if (p.n >= min) out.push(p);
  }
  return out.sort((a, b) => b.n - a.n);
}
/** One line per problem, or an empty list. */
export function problems(r: Report): string[] {
  const at = (p: Patch) => `(${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}), ${p.n} spots within x ${p.x0.toFixed(1)} to ${p.x1.toFixed(1)}, z ${p.z0.toFixed(1)} to ${p.z1.toFixed(1)}`;
  return [...r.spawns, ...r.ladders.map(i => `ladder ${i} can't be climbed`), ...r.unreachable.map(p => `unreachable: ${at(p)}`), ...r.traps.map(p => `trap: ${at(p)}`)];
}

/** A place to head for, and how to get there from the one before. */
export type Way = { x: number; y: number; z: number; by: Move; low: boolean; ladder: Ladder | null };
/** The quickest way between two nodes, or null. Never leaps. */
export const path = (n: Nav, from: number, to: number): Way[] | null => drain(pathSteps(n, from, to));
/** Space for one search at a time, which is a lot to make for each. What is in it for a node only counts if its `stamp` is this search's `gen`, so nothing has to be cleared between searches. */
export type Scratch = { g: Float64Array; came: Int32Array; f: Float64Array; done: Uint8Array; stamp: Uint32Array; gen: number };
export const scratch = (n: Nav): Scratch => ({ g: new Float64Array(n.x.length), came: new Int32Array(n.x.length), f: new Float64Array(n.x.length), done: new Uint8Array(n.x.length), stamp: new Uint32Array(n.x.length), gen: 0 });
/** Looks through at most `most` nodes, and gives up after that. With `keep`, a circle, ways that go outside it cost more, so they keep in it where they can. */
export function* pathSteps(n: Nav, from: number, to: number, s = scratch(n), side = -1, most = Infinity, keep: { x: number; z: number; r: number } | null = null): Generator<void, Way[] | null> {
  if (from < 0 || to < 0) return null;
  const { g, came, f, done, stamp } = s;
  if (++s.gen > 0xfffffff0) { stamp.fill(0); s.gen = 1; }
  const gen = s.gen, touch = (i: number) => { if (stamp[i] !== gen) { stamp[i] = gen; g[i] = Infinity; came[i] = -1; f[i] = 0; done[i] = 0; } };
  touch(from); touch(to);
  const heap: number[] = [from];
  // Over long ways it needn't be quite the quickest, or finding it takes too long, the more so as keeping off walls makes for more to look through.
  const keen = isLarge(n.world) ? 1.25 : 1, h = (i: number) => keen * Math.hypot(n.x[i] - n.x[to], n.z[i] - n.z[to]);
  const push = (i: number) => { heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) { heap[0] = last; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && f[heap[c]] < f[heap[m]]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } }
    return top;
  };
  // The other side's base, and as near as a body gets to it.
  const shut = side < 0 ? [] : n.world.bases.filter(q => q.side !== side);
  let count = 0;
  g[from] = 0; f[from] = h(from);
  while (heap.length) {
    const i = pop();
    if (i === to) break;
    if (done[i]) continue;
    done[i] = 1;
    if (++count > most) return null;
    if (count % 64 === 0) yield;
    for (let e = n.first[i]; e < n.first[i + 1]; e++) {
      // A little dearer close to walls, so ways keep off them and round corners rather than scrape them.
      const t = n.to[e];
      touch(t);
      let c = g[i] + n.cost[e] + (n.kind[e] === WALK ? TIGHT * snug(n, t) : 0);
      if (keep && (n.x[t] - keep.x) ** 2 + (n.z[t] - keep.z) ** 2 > keep.r * keep.r) c += n.cost[e] * OUTSIDE;
      if (n.kind[e] === LEAP || done[t] || c >= g[t]) continue;
      if (shut.some(q => inside(q, n, t, R))) continue;
      g[t] = c; came[t] = e; f[t] = c + h(t); push(t);
    }
  }
  if (from !== to && came[to] < 0) return null;
  const out: Way[] = [];
  for (let i = to; i !== from;) {
    const e = came[i];
    out.push({ x: n.x[i], y: n.y[i], z: n.z[i], by: MOVES[n.kind[e]], low: !!n.duck[e], ladder: n.via[e] >= 0 ? n.world.ladders[n.via[e]] : null });
    let lo = 0, hi = n.x.length;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (n.first[m] <= e) lo = m; else hi = m; }
    i = lo;
  }
  return straighten(n, from, out.reverse(), shut);
}

type Spot = { x: number; y: number; z: number };
/** How much dearer a step outside a circle to keep in is, as a share of what it would cost. */
const OUTSIDE = 3;
/** Extra cost for each way on foot missing from a node, as next to a wall or an edge. */
const TIGHT = 0.07;
const snugs = new WeakMap<Nav, Uint8Array>();
/** How many of the eight ways on foot are missing from a node, worked out the first time it is asked for. */
function snug(n: Nav, i: number): number {
  let s = snugs.get(n);
  if (!s) snugs.set(n, s = new Uint8Array(n.x.length).fill(255));
  if (s[i] === 255) { let k = 0; for (let e = n.first[i]; e < n.first[i + 1]; e++) if (n.kind[e] === WALK && Math.abs(n.y[n.to[e]] - n.y[i]) < 0.3) k++; s[i] = Math.max(0, 8 - k); }
  return s[i];
}
/** A standing node in a grid column near height `y`, or -1. */
function standAt(n: Nav, i: number, k: number, y: number): number {
  if (i < 0 || k < 0 || i >= n.nx || k >= n.nz) return -1;
  const c = k * n.nx + i;
  for (let q = n.column[c]; q < n.column[c + 1]; q++) if (Math.abs(n.y[q] - y) <= G.STEP_UP + E && !n.low[q] && !n.off[q]) return q;
  return -1;
}
/** Whether a body can walk straight from `a` to `b`: standing room at every grid point round the line, no step bigger than a stair, and kept out of `shut`. */
function straight(n: Nav, a: Spot, b: Spot, shut: Base[]): boolean {
  const ox = -(n.nx - 1) * n.cell / 2, oz = -(n.nz - 1) * n.cell / 2, d = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.max(1, Math.ceil(d / (n.cell / 2)));
  let y = a.y;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, gi = (x - ox) / n.cell, gk = (z - oz) / n.cell, i0 = Math.floor(gi + E), k0 = Math.floor(gk + E);
    let top = -Infinity;
    // A body anywhere in a cell fits if it fits at all four of its corners, as a cell is no wider than a body.
    for (const [i, k] of [[i0, k0], [i0 + 1, k0], [i0, k0 + 1], [i0 + 1, k0 + 1]]) {
      // On a grid line the far corners don't matter.
      if (i > i0 && Math.abs(gi - i0) < E || k > k0 && Math.abs(gk - k0) < E) continue;
      const q = standAt(n, i, k, y);
      // Away from its ends a short cut keeps off walls and edges, where a body brushing past could be caught or tip off.
      if (q < 0 || snug(n, q) > 1 && t * d > 0.6 && (1 - t) * d > 0.6) return false;
      top = Math.max(top, n.y[q]);
    }
    if (Math.abs(top - y) > G.STEP_UP + E) return false;
    y = top;
    if (shut.some(q => x > q.x0 - R && x < q.x1 + R && z > q.z0 - R && z < q.z1 + R && y > q.y0 - 0.5 && y < q.y1)) return false;
  }
  return Math.abs(y - b.y) <= G.STEP_UP + E;
}
/** Cuts out the grid's zigzags: on foot they go straight to the furthest way they can walk to directly. Jumps, drops, ladders and crawling are kept as they are. */
function straighten(n: Nav, from: number, ways: Way[], shut: Base[]): Way[] {
  const out: Way[] = [], plain = (w: Way) => w.by === 'walk' && !w.low && !w.ladder;
  let a: Spot = { x: n.x[from], y: n.y[from], z: n.z[from] }, low = !!n.low[from];
  for (let i = 0; i < ways.length;) {
    let j = i;
    // The last step before a jump, a drop or a crawl is kept, so they come up to it square on as the grid has it.
    if (plain(ways[i]) && !low) for (let k = i + 1; k < ways.length && k < i + 32 && k - j <= 4; k++) { if (!plain(ways[k]) || ways[k + 1] && !plain(ways[k + 1])) break; if (straight(n, a, ways[k], shut)) j = k; }
    out.push(ways[j]); a = ways[j]; low = ways[j].low; i = j + 1;
  }
  return out;
}

const inside = (q: Base, n: Nav, i: number, by = 0) => n.x[i] > q.x0 - by && n.x[i] < q.x1 + by && n.z[i] > q.z0 - by && n.z[i] < q.z1 + by && n.y[i] > q.y0 - 0.5 && n.y[i] < q.y1;

/** Further than this from the next way, a walker heads straight at it. */
const STRAIGHT = 0.7;
/** Walks a body somewhere by giving the controls for each tick, like a player would. Pass a yaw to look somewhere else on the way, and add FIRE and pitch as you please. */
export class Walker {
  readonly nav: Nav;
  /** What is left of the way. */
  ways: Way[] = [];
  protected goal = -1; private best = Infinity; private slow = 0; private back = 0; private tries = 0;
  private last = { x: 0, z: 0 };
  constructor(nav: Nav) { this.nav = nav; }
  get arrived() { return this.goal >= 0 && !this.ways.length; }
  /** False if there is no way there. */
  go(b: Body, x: number, y: number, z: number): boolean { return this.goTo(b, nodeAt(this.nav, x, y, z)); }
  goTo(b: Body, node: number): boolean {
    const p = path(this.nav, nodeAt(this.nav, b.x, b.y, b.z), node);
    return this.set(b, node, p);
  }
  protected set(b: Body, node: number, p: Way[] | null): boolean {
    this.goal = p ? node : -1; this.ways = p ?? []; this.best = Infinity; this.slow = 0; this.last = { x: b.x, z: b.z };
    return !!p;
  }
  control(b: Body, yaw?: number): K.Control {
    let t = this.ways[0];
    const far = (q: Way) => Math.hypot(q.x - b.x, q.z - b.z);
    // Through corners a little early, but exactly onto the far side of a jump or a drop.
    while (t && far(t) < (this.ways[1]?.by === 'walk' ? 0.18 : 0.08) && Math.abs(t.y - b.y) < (t.by === 'walk' ? 0.6 : 0.3) && (b.ground || t.by === 'walk')) { this.last = t; this.ways.shift(); this.best = Infinity; this.slow = 0; t = this.ways[0]; }
    if (!t) return K.tidy({ ...K.IDLE, yaw: yaw ?? 0 });
    let tx = t.x, tz = t.z, buttons = 0;
    const rung = t.ladder && b.y < t.ladder.y1 - 0.1 ? t.ladder : null;
    if (rung) {
      // Line up with the rungs, then lean on them.
      const [fx, fz] = foot(rung), off = rung.nx ? Math.abs(b.z - fz) : Math.abs(b.x - fx);
      tx = fx - (off < 0.15 ? rung.nx : 0); tz = fz - (off < 0.15 ? rung.nz : 0);
    }
    // In an elevator: up or down until level with the floor wanted, and there it stops by itself.
    if (t.by === 'lift') buttons |= b.y < t.y - 0.05 ? K.JUMP : b.y > t.y + 0.05 ? K.CROUCH : 0;
    const down = t.by === 'drop' && b.y > t.y + 0.1;
    if (down && b.climb) { buttons |= K.CROUCH; tx = b.x; tz = b.z; }
    else if (down && b.ground) { tx += Math.sign(Math.round((t.x - this.last.x) * 4)) * 0.2; tz += Math.sign(Math.round((t.z - this.last.z) * 4)) * 0.2; }
    const gap = far(t) + Math.abs(t.y - b.y) * 0.5;
    if (gap < this.best - 0.02) { this.best = gap; this.slow = 0; }
    // Not getting anywhere: back off and think again.
    else if (++this.slow > 60) { this.back = 8 + ++this.tries % 5 * 6; this.slow = 0; }
    if (this.back > 0) {
      if (--this.back === 0) this.goTo(b, this.goal);
      tx = 2 * b.x - tx; tz = 2 * b.z - tz;
    }
    const careful = t.by !== 'walk' || this.ways[1]?.by !== 'walk', k = t.ladder || t.by === 'jump' && !b.ground ? 10 : careful ? 2.5 : 8;
    if (t.low || this.ways[1]?.low && far(t) < 0.6) buttons |= K.CROUCH;
    if (t.by === 'jump' && b.ground && far(t) < 1.2) buttons |= K.JUMP;
    // Harder while crouched, which is slow, or an edge is never quite stepped off.
    const push = buttons & K.CROUCH && b.ground ? G.TUCK / G.CROUCH : 1;
    let wx: number, wz: number;
    if (careful || rung || this.back > 0 || far(t) < STRAIGHT) {
      // Each axis by itself, so being a hair out of line with a gap is soon put right.
      const pull = (d: number) => Math.abs(d) < 1e-4 ? 0 : Math.sign(d) * Math.max(0.02 * push, Math.min(1, Math.abs(d) * k * push));
      wx = pull(tx - b.x); wz = pull(tz - b.z);
    } else {
      // On foot along a long stretch, straight at it rather than first one way and then the other.
      const dx = tx - b.x, dz = tz - b.z, l = Math.hypot(dx, dz);
      wx = dx / l; wz = dz / l;
    }
    const len = Math.hypot(wx, wz), look = yaw ?? (this.slow > 10 || !len ? 0 : Math.atan2(-wx, -wz)), s = Math.sin(look), c = Math.cos(look);
    if (len > 1) { wx /= len; wz /= len; }
    return K.tidy({ b: buttons, side: wx * c - wz * s, fwd: -wx * s - wz * c, yaw: look, pitch: 0 });
  }
}

/** What robots share about a map. */
export type Guide = { nav: Nav; /** Places out of the water that can be got to and back from, by level: under the ground, on it and above it. */ under: number[]; ground: number[]; up: number[]; /** Where they can be sent. */ good: Uint8Array };
// Worlds live for the life of the server. Keep builds alive between lobby ticks,
// but let the last match holding a guide release it when it ends.
const guides = new WeakMap<World, WeakRef<Guide>>();
const preparing = new Map<World, { it: Generator<void, Guide> | null; done: Guide | null; wait: number; last: number }>();
function* guideSteps(w: World): Generator<void, Guide> {
  const nav = yield* navSteps(w), starts: number[] = [];
  yield;
  for (const s of w.spawns) starts.push(nodeAt(nav, s.x, s.y, s.z));
  const reach = yield* floodSteps(nav, starts), home = yield* floodSteps(nav, starts, true);
  const under: number[] = [], ground: number[] = [], up: number[] = [], good = new Uint8Array(nav.x.length);
  for (let i = 0; i < nav.x.length; i++) if (reach[i] && home[i] && !w.bases.some(q => inside(q, nav, i, R))) { good[i] = 1; if (!nav.off[i] && !nav.low[i] && !nav.wet[i]) { const h = nav.y[i] - lieAt(w, nav.x[i], nav.z[i]); (h < -1.3 ? under : h > 1.3 ? up : ground).push(i); } }
  return { nav, under, ground, up, good };
}
function* floodSteps(n: Nav, from: number[], back = false): Generator<void, Uint8Array> {
  const it = new Uint8Array(n.x.length), q = from.filter(i => i >= 0);
  for (const i of q) it[i] = 1;
  if (!back) for (let k = 0; q.length;) { const i = q.pop()!; if (++k % 512 === 0) yield; for (let e = n.first[i]; e < n.first[i + 1]; e++) if (n.kind[e] !== LEAP && !it[n.to[e]]) { it[n.to[e]] = 1; q.push(n.to[e]); } }
  else {
    const first = new Int32Array(n.x.length + 1), to = new Int32Array(n.to.length);
    for (let e = 0; e < n.to.length; e++) if (n.kind[e] !== LEAP) first[n.to[e] + 1]++;
    for (let i = 1; i < first.length; i++) first[i] += first[i - 1];
    const at = first.slice();
    yield;
    for (let i = 0; i < n.x.length; i++) { if (i % 1024 === 0) yield; for (let e = n.first[i]; e < n.first[i + 1]; e++) if (n.kind[e] !== LEAP) to[at[n.to[e]]++] = i; }
    for (let k = 0; q.length;) { const i = q.pop()!; if (++k % 512 === 0) yield; for (let e = first[i]; e < first[i + 1]; e++) if (!it[to[e]]) { it[to[e]] = 1; q.push(to[e]); } }
  }
  return it;
}
/** The guide to a map, made once for every room and worked on for at most `ms` at a time. Null until it is finished. */
export function guideOf(w: World, ms: number): Guide | null {
  const t = performance.now();
  for (const [world, job] of preparing) if (world !== w && t - job.last > 1000) preparing.delete(world);
  let g = preparing.get(w);
  if (!g) {
    const done = guides.get(w)?.deref() ?? null;
    preparing.set(w, g = { it: done ? null : guideSteps(w), done, wait: 0, last: t });
  }
  g.last = t;
  if (g.done) return g.done;
  // Several rooms waiting for it don't work on it all at once.
  if (t < g.wait) return null;
  while (performance.now() - t < ms) {
    const r = g.it!.next();
    if (r.done) {
      g.it = null;
      guides.set(w, new WeakRef(r.value));
      return g.done = r.value;
    }
  }
  g.last = performance.now();
  g.wait = t + 10;
  return null;
}
