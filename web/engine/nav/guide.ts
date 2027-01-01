// What robots share about a map: the ways about it, and where on it they can be sent. Slow to work out, so a match does
// it in slices.
import { spare, spend } from '../../kit/spare.ts';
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
/**
 * A guide being made, or just asked for, at `last`. Robots need it in `due` ticks, as the room that needs it soonest said
 * at `said`. One that can't be made is `broken`, with why.
 */
type Job = {
  w: World;
  steps: Generator<void, Guide> | null;
  done: Guide | null;
  broken?: { why: unknown };
  last: number;
  /** When a lobby last gave time for it. */
  lobby: number;
  due: number;
  said: number;
};
const jobs = new Map<World, Job>();
/** How long, in milliseconds, one is kept that nobody asks for, and how soon it is no longer worked on. */
const FORGET = 1000;
const RECENT = 50;
/** How long after one lobby has given time for a guide others that wait for it give none. */
const REST = 10;
/** Ticks between guides due as good as together. Those asked for already this tick are one nearer than the others. */
const TOGETHER = 3;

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

const sizeOf = ({ w }: Job) => w.w * w.d;
/**
 * The guide to work on: the one due soonest, and of those due together the one to the smallest map. Made one after another
 * rather than side by side, most are ready sooner and none later. With nothing due, each lobby works on its `own`.
 */
function nextJob(own: Job, now: number): Job {
  const wanted = [...jobs.values()].filter(j => j.steps && now - j.said < RECENT);
  const soonest = Math.min(...wanted.map(j => j.due));
  if (soonest === Infinity) return own;
  return wanted.filter(j => j.due <= soonest + TOGETHER).reduce((a, b) => (sizeOf(b) < sizeOf(a) ? b : a));
}
/** Goes on with it. If it can't be made, only the rooms that ask for it are to hear of that. */
function workOn(job: Job) {
  try {
    const step = job.steps!.next();
    if (!step.done) return;
    job.done = step.value;
    guides.set(job.w, new WeakRef(step.value));
  } catch (why) {
    job.broken = { why };
  }
  job.steps = null;
}

/** Works on guides for up to `ms` of what is left of the tick's, or until `job` is finished. */
function giveTime(job: Job, ms: number, due: number, start: number) {
  // Another room may need it sooner, for as long as it goes on asking.
  if (due <= job.due || start - job.said >= RECENT) {
    job.due = due;
    job.said = start;
  }
  if (due === Infinity) {
    if (start - job.lobby < REST) return;
    job.lobby = start;
  }
  const end = start + Math.min(ms, spare.left);
  let now = start;
  let next: Job | undefined;
  for (; job.steps && now < end; now = performance.now()) {
    if (!next?.steps) next = nextJob(job, start);
    workOn(next);
  }
  spend(now - start);
}

/**
 * The guide to a map, made once for every room. Null until it is finished, and until then whoever asks gives up to `ms`
 * of what the tick can spare to whichever guide is due soonest, which may be another room's. Robots need this one in
 * `due` ticks, if a match has started.
 */
export function guideOf(w: World, ms: number, due = Infinity): Guide | null {
  if (w.under) return guideOver(w, w.under, ms, due);
  const start = performance.now();
  let job = jobs.get(w);
  if (!job) {
    const done = guides.get(w)?.deref() ?? null;
    const never = -Infinity;
    job = { w, steps: done ? null : guideSteps(w), done, last: start, lobby: never, due, said: never };
    jobs.set(w, job);
    forget();
  }
  job.last = start;
  if (ms > 0) giveTime(job, ms, due, start);
  if (job.broken) throw job.broken.why;
  return job.done;
}

// ---- A map with more on it for one match

const overs = new WeakMap<World, Guide>();
function guideOver(w: World, map: World, ms: number, due: number): Guide | null {
  const made = overs.get(w);
  if (made) return made;
  const guide = guideOf(map, ms, due);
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
