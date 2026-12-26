// What a steed meets: walls, roofs too low for whoever is on it, things standing about, craft and other steeds.
// Everything here only looks, and gives the same answer to the server and to browsers.
// How the ground feels under it is as a wheel feels it (fleet/solid.ts under), so that it goes up the island's steps as
// if they were slopes.
import type { World } from '../../../engine/world.ts';
import { BULK, CRAFT, type Drive } from '../fleet/drive.ts';
import { EACH_NEAR, EDGE, full, meet, under, type Near } from '../fleet/solid.ts';
import { fieldOf, strewn } from '../toys/toy.ts';
import { KINDS, RAIL, SPEC, type Name } from './kinds.ts';

/** How much higher than what it stands on something may be and still be stepped up onto. */
export const STEP = 0.6;
/** From the hips of whoever is on it to the top of their head, upright and bent low, in metres. */
export const TALL = 1.12;
export const LOW = 0.55;
/** How wide they are, to each side. */
const RIDER = 0.28;

/**
 * Other steeds close by, HERD numbers each: its id, its place in KINDS or KINDS.length for the hitching rail, x, y, z,
 * its yaw, how fast it goes along x and z, and 1 if anyone could get on.
 */
export type Herd = readonly number[];
export const HERD = 9;
const HITCH = { wide: RAIL.long, long: 0.12, high: RAIL.high, low: 0 };
/** What one of those is like to run into. */
export const shapeOf = (kind: number) => (kind < KINDS.length ? SPEC[KINDS[kind]] : HITCH);
const lowOf = (kind: number) => (KINDS[kind] === 'dolphin' ? -0.35 : 0);

/**
 * Which boxes of a world are leaves. A rider brushes through those, as nobody would thank a horse for stopping at every
 * tree.
 */
const leaves = new WeakMap<object, Uint8Array>();
export function leavesOf(w: World): Uint8Array {
  const known = leaves.get(w.boxes);
  if (known) return known;
  const { boxes, under } = w;
  const leafy = new Uint8Array(boxes.length);
  leaves.set(boxes, leafy);
  // What a match puts up comes after what the island has already, which is the same for all of them.
  let i = 0;
  if (under && under.boxes !== boxes && under.boxes.length <= boxes.length) {
    leafy.set(leavesOf(under));
    i = under.boxes.length;
  }
  for (; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.off && b.breeze !== undefined) leafy[i] = 1;
  }
  return leafy;
}
/**
 * Whether it has room there: its posts, each over whatever it stands on and could climb, and `rider` metres over the
 * saddle for whoever is on it, or 0 for nobody.
 * `rise` is how much higher each metre ahead is, and `climb` how high a step it takes.
 */
export function room(
  w: World,
  kind: Name,
  x: number,
  y: number,
  z: number,
  yaw: number,
  rise: number,
  climb: number,
  rider: number,
): boolean {
  const { posts, post: r, high, seat } = SPEC[kind];
  const ground = w.terrain.h;
  const leafy = leavesOf(w);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - EDGE;
  const ez = w.d / 2 - EDGE;
  const body = Math.min(high, seat[1] + 0.1);
  for (const a of posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    const at = y + rise * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez) return false;
    const from = Math.max(at, under(w, px, pz, at, climb)) + 0.02 + climb;
    if (full(w, ground, leafy, px - r, pz - r, px + r, pz + r, from, from, Math.max(from + 0.3, at + body)))
      return false;
  }
  if (!rider) return true;
  const px = x - fx * seat[2];
  const pz = z - fz * seat[2];
  const up = y + seat[1] - rise * seat[2];
  return !full(w, ground, leafy, px - RIDER, pz - RIDER, px + RIDER, pz + RIDER, up, up, up + rider);
}
/** Whether a swimmer's middle has room there, clear of everything, with whoever is on it. */
export function clear(w: World, kind: Name, x: number, y: number, z: number, yaw: number, rider: number): boolean {
  const { posts, post: r, seat } = SPEC[kind];
  const ground = w.terrain.h;
  const leafy = leavesOf(w);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - EDGE;
  const ez = w.d / 2 - EDGE;
  const low = y - 0.32;
  for (const a of posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez) return false;
    if (full(w, ground, leafy, px - r, pz - r, px + r, pz + r, low, low, y + 0.34)) return false;
  }
  if (!rider) return true;
  const px = x - fx * seat[2];
  const pz = z - fz * seat[2];
  const top = y + seat[1] + rider;
  return !full(w, ground, leafy, px - RIDER, pz - RIDER, px + RIDER, pz + RIDER, y + 0.3, y + 0.3, top);
}

const way = { x: 0, z: 0 };
/** What it would be into worst, there: which way out, and how fast that goes. */
export const met = {
  /** How far into it. 0 is clear. */
  deep: 0,
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  /** How heavy that is, or Infinity for what never moves. */
  mass: 0,
  /** Something small and round, that it can go round. */
  round: false,
};
function meets(deep: number, x: number, z: number, vx: number, vz: number, mass: number, round: boolean) {
  if (deep <= met.deep) return;
  met.deep = deep;
  met.x = x;
  met.z = z;
  met.vx = vx;
  met.vz = vz;
  met.mass = mass;
  met.round = round;
}
/** How far it would be into the worst of what stands about it there: other steeds, craft, toys, tents. 0 is clear. */
export function against(
  w: World,
  kind: Name,
  x: number,
  y: number,
  z: number,
  yaw: number,
  herd: Herd | undefined,
  craft: Near | undefined,
): number {
  met.deep = 0;
  const low = y + (kind === 'dolphin' ? -0.3 : 0);
  const high = low + SPEC[kind].high;
  if (herd) meetHerd(kind, x, z, yaw, low, high, herd);
  if (craft) meetCraft(kind, x, z, yaw, low, high, craft);
  meetStrewn(w, kind, x, y, z, yaw, high);
  return met.deep;
}
function meetHerd(kind: Name, x: number, z: number, yaw: number, low: number, high: number, herd: Herd) {
  const { wide, long } = SPEC[kind];
  for (let i = 0; i < herd.length; i += HERD) {
    const k = herd[i + 1];
    const other = shapeOf(k);
    const bottom = herd[i + 3] + lowOf(k);
    const far = long + wide + other.long + other.wide;
    if (Math.abs(herd[i + 2] - x) > far || Math.abs(herd[i + 4] - z) > far) continue;
    if (low >= bottom + other.high || high <= bottom) continue;
    const deep = meet(x, z, yaw, wide, long, herd[i + 2], herd[i + 4], herd[i + 5], other.wide, other.long, way);
    const mass = k < KINDS.length ? SPEC[KINDS[k]].mass : Infinity;
    meets(deep, way.x, way.z, herd[i + 6], herd[i + 7], mass, false);
  }
}
function meetCraft(kind: Name, x: number, z: number, yaw: number, low: number, high: number, craft: Near) {
  const { wide, long } = SPEC[kind];
  for (let i = 0; i < craft.length; i += EACH_NEAR) {
    const other = BULK[craft[i]];
    const bottom = craft[i + 2];
    const far = long + wide + other.long + other.wide;
    if (Math.abs(craft[i + 1] - x) > far || Math.abs(craft[i + 3] - z) > far) continue;
    if (low >= bottom + Math.min(2, other.high) || high <= bottom + other.low) continue;
    const deep = meet(x, z, yaw, wide, long, craft[i + 1], craft[i + 3], craft[i + 4], other.wide, other.long, way);
    meets(deep, way.x, way.z, craft[i + 5], craft[i + 6], other.mass * 4, false);
  }
}
/** Toys, and whatever else somebody has set out for the match, are all as good as round. */
function meetStrewn(w: World, kind: Name, x: number, y: number, z: number, yaw: number, high: number) {
  const field = fieldOf(w);
  const about = strewn(w);
  const { posts, post } = SPEC[kind];
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  for (const a of posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    const round = (tx: number, tz: number, r: number, foot: number, top: number) => {
      const dx = px - tx;
      const dz = pz - tz;
      const reach = r + post;
      const d2 = dx * dx + dz * dz;
      if (d2 >= reach * reach || y + STEP >= top || high <= foot) return;
      const d = Math.sqrt(d2) || 0.01;
      meets(reach - d, dx / d, dz / d, 0, 0, Infinity, true);
    };
    for (const toy of field?.near(px, pz) ?? []) {
      for (const [tx, tz, r, tall] of toy.rounds) round(tx, tz, r, toy.y, toy.y + tall);
    }
    for (const o of about) {
      if (Math.abs(o.x - px) < 2.5 && Math.abs(o.z - pz) < 2.5) round(o.x, o.z, o.r, o.y0, o.y1);
    }
  }
}
/** Craft as Near has them. */
export const listed = (all: readonly Drive[], x: number, y: number, z: number, far: number): number[] =>
  all.flatMap(q =>
    Math.abs(q.x - x) < far && Math.abs(q.z - z) < far && Math.abs(q.y - y) < 6
      ? [CRAFT.indexOf(q.kind), q.x, q.y, q.z, q.yaw, q.vx, q.vz]
      : [],
  );
