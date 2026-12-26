// Where what lives in the sea can go: rounds to swim, each tried against the whole world once when it is chosen, so
// that nothing needs asking while it swims.
import { airy, groundAt, overlaps, type World } from '../../../engine/world.ts';
import { hash } from '../../../engine/kit.ts';

/**
 * How many places a round is kept as, evenly along it. Five numbers for each: x, y, z, how far anything can stray to a
 * side there, and how far up or down.
 */
export const STEPS = 64;
export const WIDE = 5;
export type Round = {
  at: Float32Array;
  /** Metres round. */ long: number;
  /** A ball that holds it all. */ x: number;
  y: number;
  z: number;
  r: number;
};
const ROOMS = [3.6, 2.4, 1.5, 0.9, 0.5];

const seas = new WeakMap<World, World['water']>();
/** The deep waters alone: there are hundreds of ponds and streams. */
const deeps = (w: World) => {
  let q = seas.get(w);
  if (!q) seas.set(w, (q = w.water.filter(p => p.deep)));
  return q;
};
/** How far below the open sea's surface the bed is, or 0 where there is no deep water. `top` is given the surface. */
export function depthAt(w: World, x: number, z: number, top?: { y: number }): number {
  let y = -Infinity;
  for (const q of deeps(w)) {
    if (q.y > y && x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1) y = q.y;
  }
  if (y === -Infinity) return 0;
  if (top) top.y = y;
  return Math.max(0, y - groundAt(w, x, z));
}
/** Whether something that reaches `r` to the sides and `h` up and down has only water round it. */
export function free(w: World, x: number, y: number, z: number, r: number, h: number, top = { y: 0 }): boolean {
  for (let i = 0; i < 5; i++) {
    const a = i ? (i & 1 ? r : -r) : 0;
    const b = i ? (i & 2 ? r : -r) : 0;
    const d = depthAt(w, x + a, z + b, top);
    if (d <= 0 || y + h > top.y - 0.12 || y - h < top.y - d + 0.05) return false;
  }
  return !overlaps(w, x - r, y - h, z - r, x + r, y + h, z + r) && !airy(w, x, y, z);
}

/**
 * Whether there is rock, or anything else built, over this spot: a cave or a wreck, which has its own inhabitants and
 * none from the open sea.
 */
export const roofed = (w: World, x: number, z: number) => {
  const top = { y: 0 };
  const d = depthAt(w, x, z, top);
  return d > 0 && overlaps(w, x - 0.2, top.y - d + Math.min(1.8, d * 0.8), z - 0.2, x + 0.2, top.y + 14, z + 0.2);
};

export type Want = {
  x: number;
  z: number;
  /** How far from the middle it goes. */ r: number;
  /** How high over the bed it keeps, from and to. */ low: number;
  high: number;
  /** How much room it needs to a side, and up and down. */ wide: number;
  tall: number;
  seed: number;
  /** Hangs from the surface by this rather than keeping over the bed. */ under?: number;
  /** Somewhere it goes by on its way. */ by?: readonly [x: number, y: number, z: number];
};

const cubic = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/**
 * One go at a round. Null if it would meet something, when another `go` is worth a try: each is of another shape, and
 * smaller.
 */
export function round(w: World, o: Want, go = 0): Round | null {
  const n = 8;
  const r = (i: number) => hash(i, o.seed * 7 + go, 301);
  const size = o.r * (1 - 0.09 * (go % 8));
  const turn = r(90) * Math.PI * 2;
  const flat = 0.6 + 0.4 * r(91);
  const p: number[] = [];
  const top = { y: 0 };
  for (let i = 0; i < n; i++) {
    let x: number, y: number, z: number;
    if (o.by && i === 0) {
      [x, y, z] = o.by;
    } else {
      const a = turn + (i / n) * Math.PI * 2;
      const d = size * (0.62 + 0.38 * r(i)) + (o.by ? 0 : (r(92) - 0.5) * size * 0.3);
      const u = Math.cos(a) * d;
      const v = Math.sin(a) * d * flat;
      x = o.x + u * Math.cos(turn) - v * Math.sin(turn);
      z = o.z + u * Math.sin(turn) + v * Math.cos(turn);
      const deep = depthAt(w, x, z, top);
      if (deep < o.tall * 2 + 0.3) return null;
      const from = top.y - deep + Math.max(o.low, o.tall + 0.1);
      const to = Math.min(top.y - o.tall - 0.3, top.y - deep + o.high);
      y = o.under === undefined ? from + Math.max(0, to - from) * r(i + 20) : top.y - o.under * (0.7 + 0.6 * r(i + 20));
      y = Math.max(y, Math.min(from, to));
      // Over whatever stands here, if there is a way over it.
      for (let up = 0; up < 6 && !free(w, x, y, z, o.wide, o.tall); up++) y += 0.9;
    }
    p.push(x, y, z);
  }
  // Smoothly through them, and then evenly along that.
  const fine = 256;
  const all = new Float32Array(fine * 3);
  const run = new Float32Array(fine + 1);
  for (let i = 0; i < fine; i++) {
    const u = (i / fine) * n;
    const j = Math.floor(u);
    const t = u - j;
    for (let c = 0; c < 3; c++)
      all[i * 3 + c] = cubic(
        p[((j + n - 1) % n) * 3 + c],
        p[j * 3 + c],
        p[((j + 1) % n) * 3 + c],
        p[((j + 2) % n) * 3 + c],
        t,
      );
  }
  for (let i = 0; i < fine; i++) {
    const j = (i + 1) % fine;
    run[i + 1] =
      run[i] + Math.hypot(all[j * 3] - all[i * 3], all[j * 3 + 1] - all[i * 3 + 1], all[j * 3 + 2] - all[i * 3 + 2]);
  }
  const long = run[fine];
  const at = new Float32Array(STEPS * WIDE);
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (let i = 0, j = 0; i < STEPS; i++) {
    const s = (i / STEPS) * long;
    while (run[j + 1] < s) j++;
    const t = (s - run[j]) / (run[j + 1] - run[j] || 1);
    const a = j * 3;
    const b = ((j + 1) % fine) * 3;
    const q = i * WIDE;
    const x = (at[q] = all[a] + (all[b] - all[a]) * t);
    const y = (at[q + 1] = all[a + 1] + (all[b + 1] - all[a + 1]) * t);
    const z = (at[q + 2] = all[a + 2] + (all[b + 2] - all[a + 2]) * t);
    if (!free(w, x, y, z, o.wide, o.tall)) return null;
    // Halfway on to the next as well, or a thin post could stand between two.
    const m = (t * (run[j + 1] - run[j]) + run[j] + long / STEPS / 2) % long;
    let e = j;
    while (run[e + 1] < m && e < fine - 1) e++;
    if (!free(w, all[e * 3], all[e * 3 + 1], all[e * 3 + 2], o.wide, o.tall)) return null;
    at[q + 3] = Math.max(o.wide, ROOMS.find(k => k > o.wide && free(w, x, y, z, k, Math.min(k, 1.2) * 0.8)) ?? 0);
    at[q + 4] = Math.max(o.tall, Math.min(at[q + 3], 1.2) * 0.8 * (at[q + 3] > o.wide ? 1 : 0));
    mx += x / STEPS;
    my += y / STEPS;
    mz += z / STEPS;
  }
  // Room opens and closes gently, so that a shoal draws in before a gap and not at it.
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < STEPS * 2; i++) {
      for (const c of [3, 4]) {
        const a = (k ? STEPS * 2 - i : i) % STEPS;
        const b = (a + (k ? 1 : STEPS - 1)) % STEPS;
        at[a * WIDE + c] = Math.min(at[a * WIDE + c], at[b * WIDE + c] + (long / STEPS) * 0.5);
      }
    }
  }
  let far = 0;
  for (let i = 0; i < STEPS; i++)
    far = Math.max(far, Math.hypot(at[i * WIDE] - mx, at[i * WIDE + 1] - my, at[i * WIDE + 2] - mz));
  return { at, long, x: mx, y: my, z: mz, r: far };
}
/**
 * Where a round is `s` metres along it, into `out`: x, y, z, the room to a side and up, and which way it is going, as a
 * flat unit vector and a climb.
 */
export function along(q: Round, s: number, out: Float32Array) {
  const u = ((((s / q.long) % 1) + 1) % 1) * STEPS;
  const i = Math.floor(u) % STEPS;
  const t = u - Math.floor(u);
  const a = i * WIDE;
  const b = ((i + 1) % STEPS) * WIDE;
  const c = ((i + 2) % STEPS) * WIDE;
  const p = q.at;
  for (let k = 0; k < WIDE; k++) out[k] = p[a + k] + (p[b + k] - p[a + k]) * t;
  const x = (p[b] - p[a]) * (1 - t) + (p[c] - p[b]) * t;
  const y = (p[b + 1] - p[a + 1]) * (1 - t) + (p[c + 1] - p[b + 1]) * t;
  const z = (p[b + 2] - p[a + 2]) * (1 - t) + (p[c + 2] - p[b + 2]) * t;
  const l = Math.hypot(x, z) || 1e-6;
  out[5] = x / l;
  out[6] = z / l;
  out[7] = y / l;
}
