// What robots share about a map: the ways about it, and where on it they can be sent. Slow to work out, so a match does
// it in slices.
import { HALF, TALL } from '../numbers.ts';
import { overlaps, type World } from '../world.ts';
import { navSteps } from './build.ts';
import { levelOf } from './check.ts';
import { floodSteps } from './flood.ts';
import { eachNode, inAnyBase, nodeAt, type Nav } from './graph.ts';
import { REGION_MIN_NODES, regionSteps } from './regions.ts';

export type Guide = {
  nav: Nav;
  /** Places out of the water that can be got to and back from, by level: under the ground, on it and above it. */
  under: number[];
  ground: number[];
  up: number[];
  /** Where they can be sent. */
  good: Uint8Array;
  /** The guide to only what the map itself has on it, which is kept for as long as this is. */
  of?: Guide;
};

function* guideSteps(w: World): Generator<void, Guide> {
  const nav = yield* navSteps(w);
  yield;
  // A field nobody starts on foot in has only places scattered over it.
  const starts = (w.spawns.length ? w.spawns : w.scattered).map(s => nodeAt(nav, s.x, s.y, s.z));
  const reach = yield* floodSteps(nav, starts);
  const home = yield* floodSteps(nav, starts, { back: true });
  if (nav.count >= REGION_MIN_NODES) yield* regionSteps(nav);
  const guide: Guide = { nav, under: [], ground: [], up: [], good: new Uint8Array(nav.count) };
  for (let node = 0; node < nav.count; node++) {
    if ((node & 16383) === 16383) yield;
    if (!reach[node] || !home[node] || inAnyBase(w.bases, nav.x(node), nav.y(node), nav.z(node))) continue;
    guide.good[node] = 1;
    if (!nav.off[node] && !nav.low[node] && !nav.wet[node]) guide[levelOf(nav, node)].push(node);
  }
  return guide;
}

// Worlds live for the life of the server. Keep builds alive between lobby ticks,
// but let the last match holding a guide release it when it ends.
const guides = new WeakMap<World, WeakRef<Guide>>();
/** Guides being made, or just asked for. Nothing works on one before `wait`, and it was last asked for at `last`. */
type Job = { steps: Generator<void, Guide> | null; done: Guide | null; wait: number; last: number };
const jobs = new Map<World, Job>();
/** How long, in milliseconds, one is kept that nobody asks for, and how long others wait once one has worked on it. */
const FORGET = 1000;
const REST = 10;

let forgetting: NodeJS.Timeout | undefined;
/** Lets go of those nobody has asked for in a while, and looks again later as long as there are any. */
function forget() {
  const now = performance.now();
  for (const [world, job] of jobs) {
    if (now - job.last > FORGET) jobs.delete(world);
  }
  clearTimeout(forgetting);
  forgetting = jobs.size ? setTimeout(forget, FORGET) : undefined;
  // Never what keeps a server, a test or a script running.
  forgetting?.unref();
}

/** The guide to a map, made once for every room and worked on for at most `ms` at a time. Null until it is finished. */
export function guideOf(w: World, ms: number): Guide | null {
  if (w.under) return guideOver(w, w.under, ms);
  const now = performance.now();
  let job = jobs.get(w);
  if (!job) {
    const done = guides.get(w)?.deref() ?? null;
    jobs.set(w, (job = { steps: done ? null : guideSteps(w), done, wait: 0, last: now }));
    forget();
  }
  job.last = now;
  if (job.done) return job.done;
  // Several rooms waiting for it don't work on it all at once.
  if (now < job.wait) return null;
  while (performance.now() - now < ms) {
    const step = job.steps!.next();
    if (step.done) {
      job.steps = null;
      job.done = step.value;
      guides.set(w, new WeakRef(step.value));
      return step.value;
    }
  }
  job.last = performance.now();
  job.wait = now + REST;
  return null;
}

// ---- A map with more on it for one match

const overs = new WeakMap<World, Guide>();
function guideOver(w: World, map: World, ms: number): Guide | null {
  const made = overs.get(w);
  if (made) return made;
  const guide = guideOf(map, ms);
  if (!guide) return null;
  const over = builtOver(w, guide);
  overs.set(w, over);
  return over;
}

/** How far under a floor laid for one match the ground may be for it to be what they walk on instead, in metres. */
const UNDER = 2.2;

/**
 * The guide to a map with more on it for one match. All it has of its own is which places are built over, so that
 * robots go round and between. They don't climb on any of it.
 */
function builtOver(w: World, map: Guide): Guide {
  const n = map.nav;
  const floors = w.floors ?? [];
  const nav = n.over(
    w,
    floors.map(f => f.y1),
  );
  const { off } = nav;
  const shut = nav.shut!;
  const good = map.good.slice();
  const close = (node: number) => {
    shut[node] = off[node] = 1;
    good[node] = 0;
  };
  const filled = (node: number, from: number, to: number) =>
    overlaps(w, n.x(node) - HALF, from, n.z(node) - HALF, n.x(node) + HALF, to, n.z(node) + HALF);

  // What there was to stand on under a new floor is on it now, and out of bounds where there is a hole in it.
  for (const [i, f] of floors.entries()) {
    eachNode(n, f.x0, f.z0, f.x1, f.z1, node => {
      const { x, y, z } = nav.at(node);
      const inside = x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1;
      if (!inside || y <= f.y0 - UNDER || y >= f.y1) return;
      nav.raise(node, i);
      if (!filled(node, f.y1 - 0.1, f.y1)) close(node);
    });
  }
  const { b } = w.grid;
  for (const id of addedBoxes(w)) {
    const o = id * 6;
    eachNode(n, b[o] - HALF, b[o + 2] - HALF, b[o + 3] + HALF, b[o + 5] + HALF, node => {
      if (shut[node] || filled(node, nav.y(node), nav.y(node) + TALL)) close(node);
    });
  }
  for (const p of w.posts ?? []) {
    const r = p.r + HALF;
    eachNode(n, p.x - r, p.z - r, p.x + r, p.z + r, node => {
      const { x, y, z } = nav.at(node);
      if (Math.hypot(x - p.x, z - p.z) < r && y < p.y1 && y + TALL > p.y0) close(node);
    });
  }
  return { ...map, nav, good, of: map };
}
/** The solid boxes that aren't the map's own, whose come first. */
function addedBoxes(w: World) {
  const { start, ids } = w.grid;
  const own = w.under!.boxes.length;
  const added = new Set<number>();
  for (let c = 0; c < w.w * w.d; c++) {
    for (let j = start[c + 1] - 1; j >= start[c] && ids[j] >= own; j--) added.add(ids[j]);
  }
  return added;
}

/**
 * Keeps the robots of one match, whose own `g` is, out of wherever between `x0`, `z0` and `x1`, `z1` `fills` says
 * something has come to stand, and gives back what lets them in again once it has gone.
 */
export function block(
  { nav: n, good, of: map }: Guide,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  fills: (x: number, y: number, z: number) => boolean,
): () => void {
  const { shut, off } = n;
  if (!shut || !map) return () => {};
  const blocked: number[] = [];
  eachNode(n, x0, z0, x1, z1, node => {
    // Something else may stand there already, so each is counted.
    if (shut[node] === 255 || !fills(n.x(node), n.y(node), n.z(node))) return;
    blocked.push(node);
    shut[node]++;
    off[node] = 1;
    good[node] = 0;
  });
  return () => {
    for (const node of blocked) {
      if (--shut[node]) continue;
      off[node] = map.nav.off[node];
      good[node] = map.good[node];
    }
  };
}
