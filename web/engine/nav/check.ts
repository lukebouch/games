// Looks a map over for places nobody can get to or away from, for the tests and whoever makes one.
import { fits } from '../body.ts';
import { EDGE, HALF, STEP_UP } from '../numbers.ts';
import { lieAt, overlaps, type Ladder, type World } from '../world.ts';
import { buildNav } from './build.ts';
import { flood } from './flood.ts';
import { gridStart, LADDER, nodeAt, type Nav } from './graph.ts';

/** A patch of places to stand, as its middle, how many nodes it has and its bounds. */
export type Patch = { x: number; y: number; z: number; n: number; x0: number; x1: number; z0: number; z1: number };
type Area = { level: string; x: number; z: number; n: number; reached: number; fraction: number };
export type Report = {
  nodes: number;
  reached: number;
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
  areas: Area[];
};
const AREA = 8;

/** Looks a map over. Patches of fewer than `min` nodes are only ledges and don't count. */
export function check(
  world: World,
  { cell = 0.5, min = 4, nav: n = buildNav(world, cell) }: { cell?: number; min?: number; nav?: Nav } = {},
): Report {
  const { spawns, starts } = checkSpawns(n);
  const from = starts.map(s => s.node);
  const reach = flood(n, from);
  const home = flood(n, from, { back: true });
  const leapt = flood(n, from, { leaps: true });
  const fromFirst = starts.length ? flood(n, [from[0]]) : reach;
  for (const { node, spawn } of starts) {
    if (!fromFirst[node]) spawns.push(`spawn ${spawn} can't be reached from the first`);
  }

  const lost: number[] = [];
  const stuck: number[] = [];
  const areas = new Map<string, Area>();
  let nodes = 0;
  let reached = 0;
  for (let node = 0; node < n.count; node++) {
    if (leapt[node] && !home[node]) stuck.push(node);
    if (n.off[node]) continue;
    nodes++;
    reached += reach[node];
    if (!reach[node]) lost.push(node);
    const area = areaOf(n, node, areas);
    area.n++;
    area.reached += reach[node];
    area.fraction = area.reached / area.n;
  }
  const climbed = new Set<Ladder | null>();
  for (let node = 0; node < n.count; node++) {
    const c = n.columnOf(node);
    for (let e = n.first(node); e < n.end(node); e++) {
      if (n.kind(e) === LADDER && reach[n.to(c, e)]) climbed.add(n.ladder(e));
    }
  }
  return {
    nodes,
    reached,
    fraction: nodes ? reached / nodes : 0,
    unreachable: patches(n, lost, min),
    traps: patches(n, stuck, 1),
    ladders: [...world.ladders.keys()].filter(i => !climbed.has(world.ladders[i])),
    spawns,
    areas: [...areas.values()],
  };
}

/** What is wrong with the spawns, and the nodes of those with somewhere to stand. */
function checkSpawns(n: Nav) {
  const { world } = n;
  const spawns: string[] = [];
  const starts: { node: number; spawn: number }[] = [];
  for (const [i, s] of world.spawns.entries()) {
    const at = `spawn ${i} at ${s.x}, ${s.y}, ${s.z}`;
    if (!fits(world, s.x, s.y, s.z)) spawns.push(`${at} is inside something`);
    else if (!overlaps(world, s.x - HALF, s.y - 0.1, s.z - HALF, s.x + HALF, s.y, s.z + HALF))
      spawns.push(`${at} is in the air`);
    if (Math.abs(s.x) > world.w / 2 - EDGE || Math.abs(s.z) > world.d / 2 - EDGE) spawns.push(`spawn ${i} is outside`);
    const node = nodeAt(n, s.x, s.y, s.z, 0.75);
    if (node < 0) spawns.push(`${at} has nowhere to stand`);
    else starts.push({ node, spawn: i });
  }
  return { spawns, starts };
}

function areaOf(n: Nav, node: number, areas: Map<string, Area>): Area {
  const level = levelOf(n, node);
  const x = Math.floor(n.x(node) / AREA) * AREA;
  const z = Math.floor(n.z(node) / AREA) * AREA;
  const key = `${level} ${x} ${z}`;
  let area = areas.get(key);
  if (!area) areas.set(key, (area = { level, x, z, n: 0, reached: 0, fraction: 0 }));
  return area;
}
/** Whether a place is under the ground, on it or above it. */
export function levelOf(n: Nav, node: number): 'under' | 'ground' | 'up' {
  const up = n.y(node) - lieAt(n.world, n.x(node), n.z(node));
  if (up < -1.3) return 'under';
  return up > 1.3 ? 'up' : 'ground';
}

/** Gathers nodes that touch, so a whole unreachable roof is one line of a report. */
function patches(n: Nav, nodes: number[], min: number): Patch[] {
  const left = new Set(nodes);
  const out: Patch[] = [];
  for (const start of nodes) {
    if (!left.delete(start)) continue;
    const p: Patch = { x: 0, y: n.y(start), z: 0, n: 0, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    const queue = [start];
    while (queue.length) {
      const node = queue.pop()!;
      p.n++;
      p.x0 = Math.min(p.x0, n.x(node));
      p.x1 = Math.max(p.x1, n.x(node));
      p.z0 = Math.min(p.z0, n.z(node));
      p.z1 = Math.max(p.z1, n.z(node));
      for (const next of besides(n, node)) {
        if (left.has(next) && Math.abs(n.y(next) - n.y(node)) <= STEP_UP) {
          left.delete(next);
          queue.push(next);
        }
      }
    }
    p.x = (p.x0 + p.x1) / 2;
    p.z = (p.z0 + p.z1) / 2;
    if (p.n >= min) out.push(p);
  }
  return out.sort((a, b) => b.n - a.n);
}
/** Every node in the four columns next to one's own. */
function* besides(n: Nav, node: number) {
  const i = Math.round((n.x(node) - gridStart(n.nx, n.cell)) / n.cell);
  const k = Math.round((n.z(node) - gridStart(n.nz, n.cell)) / n.cell);
  for (const [di, dk] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (i + di < 0 || k + dk < 0 || i + di >= n.nx || k + dk >= n.nz) continue;
    const c = (k + dk) * n.nx + i + di;
    for (let next = n.column[c]; next < n.column[c + 1]; next++) yield next;
  }
}

/** One line per problem, or an empty list. */
export function problems(r: Report): string[] {
  const at = (p: Patch) =>
    `(${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}), ${p.n} spots ` +
    `within x ${p.x0.toFixed(1)} to ${p.x1.toFixed(1)}, z ${p.z0.toFixed(1)} to ${p.z1.toFixed(1)}`;
  return [
    ...r.spawns,
    ...r.ladders.map(i => `ladder ${i} can't be climbed`),
    ...r.unreachable.map(p => `unreachable: ${at(p)}`),
    ...r.traps.map(p => `trap: ${at(p)}`),
  ];
}
