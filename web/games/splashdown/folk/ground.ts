// Where the island's people can walk: the floors as they really are, jetties, decks and doorsteps among them, a metre
// at a time and only as far as somebody asks.
// The server finds the ways, and browsers stand feet on the same floors.
import { cast, wadeDepth, type Post, type World } from '../../../engine/world.ts';
import { fits } from '../../../engine/body.ts';
import type { Spot } from '../parts.ts';
import { onTrack } from '../railway/line.ts';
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
    onTrack(w, x, h.y, z, -0.2)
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
export const mid = (n: number) => Math.floor(n) + 0.5;
export const keyOf = (w: World, x: number, z: number, y: number) =>
  (Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)) * 256 + Math.round(y * 2) + 20;
/**
 * The next metre over, and how high it is, or null if they can't get there from here. Looked at halfway too, for a
 * fence between. `on` is what finds the floor.
 */
export function over(w: World, x: number, y: number, z: number, i: number, k: number, on = stand): number | null {
  const half = on(w, x + i / 2, z + k / 2, y);
  return half === null ? null : on(w, x + i, z + k, half);
}

/** Everywhere within `r` metres that can be walked to from a place, nearest first, up to `most` metres of it. */
export function* patch(w: World, from: Spot, r: number, most = 900): Generator<void, Spot[]> {
  const x0 = mid(from.x);
  const z0 = mid(from.z);
  const y0 = stand(w, x0, z0, from.y);
  if (y0 === null) return [];
  const all: Spot[] = [{ x: x0, y: y0, z: z0 }];
  const seen = new Set([keyOf(w, x0, z0, y0)]);
  for (let n = 0; n < all.length && all.length < most; n++) {
    if (n % 128 === 127) yield;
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
export type About = Map<number, Post[]>;
const metre = (x: number, z: number) => Math.floor(z) * 4096 + Math.floor(x);
/**
 * Whatever stands about that is in the way of somebody going from one of those places to the other: everything within
 * reach, but for what they are in already or are going into, as a bed is.
 */
export function between(w: World, a: Spot, b: Spot): About {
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
export function amid(w: World, x: number, y: number, z: number, about: About): boolean {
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
