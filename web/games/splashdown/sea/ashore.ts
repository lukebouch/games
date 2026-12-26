// Which way a robot in deep water swims to get out of it soonest: onto a beach, up onto a dock or a rock, or to a
// ladder. Worked out once for a map, over every metre of its sea.
import { fits } from '../../../engine/body.ts';
import { HALF } from '../../../engine/numbers.ts';
import { AFLOAT, type World } from '../../../engine/world.ts';
import { guideOf, nodeAt, type Guide } from '../../../engine/nav.ts';
import { SPEC, isBoat } from '../fleet/craft.ts';
import type { Craft } from '../fleet/drive.ts';
import { REACH } from './swim.ts';

/**
 * `next` is the metre to swim to from each, itself where they can get out, and -1 where there is no way. `out` is what
 * to make for there. `low` is the same for whoever is beneath a dock, out into the open again. `shoal` is where they
 * can stand, but the bank is more than a step up, so that they climb out as from the deep.
 */
export type Ashore = {
  next: Int32Array;
  low: Int32Array;
  shoal: Uint8Array;
  out: Map<number, readonly [x: number, z: number]>;
};
/**
 * By the land they are for, as each match has a world of its own, and nothing that comes and goes from one to the next
 * stands in the sea.
 */
const made = new WeakMap<World['terrain'], Ashore>();
const cellOf = (w: World, x: number, z: number) => {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i < 0 || k < 0 || i >= w.w || k >= w.d ? -1 : k * w.w + i;
};
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Only onto places that robots can go on from, by `guide`. */
export function ashoreOf(w: World, { nav, good }: Guide): Ashore {
  const had = made.get(w.terrain);
  if (had) return had;
  const { h } = w.terrain;
  const { start } = w.grid;
  const n = w.w * w.d;
  const next = new Int32Array(n).fill(-1);
  const low = new Int32Array(n).fill(-1);
  const out: Ashore['out'] = new Map();
  const open = new Uint8Array(n);
  const under = new Uint8Array(n);
  const shoal = new Uint8Array(n);
  const top = new Float32Array(n).fill(-Infinity);
  const at = (c: number): [number, number] => [(c % w.w) + 0.5 - w.w / 2, Math.floor(c / w.w) + 0.5 - w.d / 2];
  for (const q of w.deeps ?? []) {
    for (let z = Math.max(q.z0, -w.d / 2); z < Math.min(q.z1, w.d / 2); z++) {
      for (let x = Math.max(q.x0, -w.w / 2); x < Math.min(q.x1, w.w / 2); x++) {
        const c = cellOf(w, x, z);
        const [mx, mz] = at(c);
        top[c] = q.y;
        if (h[c] < q.y - AFLOAT && (start[c] === start[c + 1] || fits(w, mx, q.y - 1.25, mz, 1.7))) open[c] = 1;
        else if (h[c] < q.y - AFLOAT && fits(w, mx, Math.max(q.y - BELOW, h[c] + 0.05), mz, 1.2)) under[c] = 1;
      }
    }
  }
  for (const walked of [0, 1]) {
    for (let i = 0; i < nav.x.length; i++) {
      if (nav.wet[i] && !good[i] !== !!walked) {
        const c = cellOf(w, nav.x[i], nav.z[i]);
        if (!open[c] && !under[c] && !nav.low[i]) shoal[c] = 1 - walked;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    if (shoal[c]) open[c] = 1;
  }
  // Round whatever is moored there, too.
  for (const m of w.marks ?? []) {
    if (m.kind === 'craft' && (isBoat(m.is as Craft) || m.is === 'sub')) {
      const { wide, long } = SPEC[m.is as Craft];
      const s = Math.sin(m.yaw);
      const k = Math.cos(m.yaw);
      for (let j = -4; j <= 4; j++) {
        for (let i = -4; i <= 4; i++) {
          const c = cellOf(w, m.x + i, m.z + j);
          if (c < 0) continue;
          const [x, z] = at(c);
          const dx = x - m.x;
          const dz = z - m.z;
          if (Math.abs(dx * k - dz * s) < wide + 0.4 && Math.abs(dx * s + dz * k) < long + 0.4) open[c] = under[c] = 0;
        }
      }
    }
  }
  const queue: number[] = [];
  const from = (c: number, x: number, z: number) => {
    if (c >= 0 && next[c] < 0) {
      next[c] = c;
      out.set(c, [x, z]);
      queue.push(c);
    }
  };
  // The sea is level, so any of it says how high it is by a shore.
  const y = w.deeps?.[0]?.y ?? 0;
  const wet = (c: number) => AROUND.some(([i, k]) => open[c + k * w.w + i]);
  for (let i = 0; i < nav.x.length; i++) {
    if (good[i] && nav.y[i] > y - AFLOAT - 0.05 && nav.y[i] <= y + REACH) {
      const c = cellOf(w, nav.x[i], nav.z[i]);
      if (wet(c)) from(c, nav.x[i], nav.z[i]);
    }
  }
  for (const l of w.ladders) {
    const x = (l.x0 + l.x1) / 2;
    const z = (l.z0 + l.z1) / 2;
    if (l.y0 < y && l.y1 > y && nodeAt(nav, x - l.nx, l.y1, z - l.nz, 1.5, good) >= 0)
      from(cellOf(w, x, z), x - l.nx * 2, z - l.nz * 2);
  }
  const spread = (over: Uint8Array, to: Int32Array) => {
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      const x = c % w.w;
      for (const [i, k] of AROUND) {
        const e = c + k * w.w + i;
        if (
          x + i < 0 ||
          x + i >= w.w ||
          e < 0 ||
          e >= n ||
          !over[e] ||
          to[e] >= 0 ||
          (i && k && !(over[c + i] && over[c + k * w.w]))
        )
          continue;
        to[e] = c;
        queue.push(e);
      }
    }
  };
  spread(open, next);
  queue.length = 0;
  for (let c = 0; c < n; c++) {
    if (under[c]) {
      for (const [i, k] of AROUND) {
        const e = c + k * w.w + i;
        if (!(i && k) && open[e] && next[e] >= 0) {
          low[c] = e;
          queue.push(c);
          break;
        }
      }
    }
  }
  spread(under, low);
  const a = { next, low, shoal, out };
  made.set(w.terrain, a);
  return a;
}
/**
 * The same, if it has been worked out or now can be, and otherwise null. Goes by the guide to the map as it always is,
 * as the one with a match's own things on it takes a while to make. `spare` is for if that one has been let go.
 */
export function ashoreIn(w: World, spare: Guide | null = null): Ashore | null {
  const had = made.get(w.terrain);
  if (had) return had;
  const guide = guideOf(w.under ?? w, 0) ?? spare;
  return guide && ashoreOf(w, guide);
}
/**
 * How far down whoever is beneath a dock keeps, in metres from the surface to their feet: clear of the boards along its
 * edges, which hang lower than the rest of it.
 */
export const BELOW = 1.95;
/** Whether there is a dock or the like over all of that metre, with a way out from beneath it. */
export const covered = (w: World, { low }: Ashore, x: number, z: number) => low[cellOf(w, x, z)] >= 0;
/** Whether that metre is shallows that nobody can walk out of. */
export function stranded(w: World, { shoal, next }: Ashore, x: number, z: number): boolean {
  const c = cellOf(w, x, z);
  const is = (c: number) => c >= 0 && !!shoal[c] && next[c] >= 0;
  // Right at the edge of a ledge their middle is out over deeper water, though they stand on what is under their heels.
  return (
    is(c) ||
    (c >= 0 &&
      w.terrain.h[c] < (w.deeps?.[0]?.y ?? -Infinity) - AFLOAT &&
      [-HALF, HALF].some(i => [-HALF, HALF].some(k => is(cellOf(w, x + i, z + k)))))
  );
}
/** How far ahead they look, in metres, so that they don't turn at every one. */
const AHEAD = 4;
/**
 * Where to make for from there, or null if nothing near leads out. `there` is that it is what they get out onto.
 * `beneath` is that there is a dock over them.
 */
export function towards(
  w: World,
  { next, low, out }: Ashore,
  x: number,
  z: number,
  beneath = false,
): { x: number; z: number; there: boolean } | null {
  let c = cellOf(w, x, z);
  if (c < 0) return null;
  const near = (to: Int32Array) =>
    to[c] >= 0
      ? c
      : (AROUND.flatMap(([i, k]) => [1, 2, 3].map(f => cellOf(w, x + i * f, z + k * f))).find(
          e => e >= 0 && to[e] >= 0,
        ) ?? -1);
  const middle = () => ({ x: (c % w.w) + 0.5 - w.w / 2, z: Math.floor(c / w.w) + 0.5 - w.d / 2, there: false });
  if (beneath) {
    const e = near(low);
    if (e >= 0) {
      c = e;
      for (let i = 0; i < 2 && low[c] >= 0; i++) c = low[c];
      return middle();
    }
  }
  c = near(next);
  if (c < 0) return null;
  for (let i = 0; i < AHEAD && next[c] !== c; i++) c = next[c];
  const o = next[c] === c ? out.get(c) : undefined;
  return o ? { x: o[0], z: o[1], there: true } : middle();
}
