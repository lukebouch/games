// What a steed meets: walls, roofs too low for whoever is on it, things standing about, craft and other steeds.
// Everything here only looks, and gives the same answer to the server and to browsers.
// How the ground feels under it is as a wheel feels it (fleet/solid.ts under), so that it goes up the island's steps as
// if they were slopes.
import type { World } from '../../../engine/world.ts';
import { BULK, CRAFT, type Drive } from '../fleet/drive.ts';
import { EACH_NEAR, meet, under, type Near } from '../fleet/solid.ts';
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
  let l = leaves.get(w.boxes);
  if (!l) {
    const { boxes, under } = w;
    leaves.set(boxes, (l = new Uint8Array(boxes.length)));
    // What a match puts up comes after what the island has already, which is the same for all of them.
    let i = 0;
    if (under && under.boxes !== boxes && under.boxes.length <= boxes.length) {
      l.set(leavesOf(under));
      i = under.boxes.length;
    }
    for (; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.off && b.breeze !== undefined) l[i] = 1;
    }
  }
  return l;
}
/** Whether anything but leaves reaches into a box, which starts higher over the ground than over what is built. */
function full(
  w: World,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  earth: number,
  built: number,
  top: number,
): boolean {
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const h = w.terrain.h;
  const leafy = leavesOf(w);
  for (let k = Math.max(0, Math.floor(z0 + hd)); k <= Math.min(w.d - 1, Math.floor(z1 + hd)); k++) {
    for (let i = Math.max(0, Math.floor(x0 + hw)); i <= Math.min(w.w - 1, Math.floor(x1 + hw)); i++) {
      const c = k * w.w + i;
      if (earth < h[c]) return true;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        if (
          x0 < b[o + 3] &&
          x1 > b[o] &&
          built < b[o + 4] &&
          top > b[o + 1] &&
          z0 < b[o + 5] &&
          z1 > b[o + 2] &&
          !leafy[ids[j]]
        )
          return true;
      }
    }
  }
  return false;
}
/** Whether anyone's head or shoulders are in some leaves there. */
export function rustles(w: World, x: number, y: number, z: number): boolean {
  const { start, ids, b } = w.grid;
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  const leafy = leavesOf(w);
  if (i < 0 || k < 0 || i >= w.w || k >= w.d) return false;
  for (let c = k * w.w + i, j = start[c]; j < start[c + 1]; j++) {
    const o = ids[j] * 6;
    if (leafy[ids[j]] && x > b[o] && x < b[o + 3] && y > b[o + 1] && y < b[o + 4] && z > b[o + 2] && z < b[o + 5])
      return true;
  }
  return false;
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
  const s = SPEC[kind];
  const r = s.post;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - 1.5;
  const ez = w.d / 2 - 1.5;
  const body = Math.min(s.high, s.seat[1] + 0.1);
  for (const a of s.posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    const at = y + rise * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez) return false;
    const from = Math.max(at, under(w, px, pz, at, climb)) + 0.02;
    if (full(w, px - r, pz - r, px + r, pz + r, from + climb, from + climb, Math.max(from + climb + 0.3, at + body)))
      return false;
  }
  if (!rider) return true;
  const px = x - fx * s.seat[2];
  const pz = z - fz * s.seat[2];
  const up = y + s.seat[1] - rise * s.seat[2];
  return !full(w, px - RIDER, pz - RIDER, px + RIDER, pz + RIDER, up, up, up + rider);
}
/** Whether a swimmer's middle has room there, clear of everything, with whoever is on it. */
export function clear(w: World, kind: Name, x: number, y: number, z: number, yaw: number, rider: number): boolean {
  const s = SPEC[kind];
  const r = s.post;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - 1.5;
  const ez = w.d / 2 - 1.5;
  for (const a of s.posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez || full(w, px - r, pz - r, px + r, pz + r, y - 0.32, y - 0.32, y + 0.34))
      return false;
  }
  const px = x - fx * s.seat[2];
  const pz = z - fz * s.seat[2];
  return !rider || !full(w, px - RIDER, pz - RIDER, px + RIDER, pz + RIDER, y + 0.3, y + 0.3, y + s.seat[1] + rider);
}

const n = { x: 0, z: 0 };
/** What it would be into worst, there: which way out, and how fast that goes. */
export const met = {
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  /** How heavy that is, or Infinity for what never moves. */ mass: 0,
  /** Something small and round, that it can go round. */ round: false,
};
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
  const s = SPEC[kind];
  const low = y + (kind === 'dolphin' ? -0.3 : 0);
  const high = low + s.high;
  let worst = 0;
  const seen = (deep: number, ox: number, oz: number, vx: number, vz: number, mass: number, round = false) => {
    if (deep > worst) {
      worst = deep;
      met.x = ox;
      met.z = oz;
      met.vx = vx;
      met.vz = vz;
      met.mass = mass;
      met.round = round;
    }
  };
  if (herd) {
    for (let i = 0; i < herd.length; i += HERD) {
      const k = herd[i + 1];
      const o = shapeOf(k);
      const by = herd[i + 3] + lowOf(k);
      const far = s.long + s.wide + o.long + o.wide;
      if (Math.abs(herd[i + 2] - x) > far || Math.abs(herd[i + 4] - z) > far || low >= by + o.high || high <= by)
        continue;
      const deep = meet(x, z, yaw, s.wide, s.long, herd[i + 2], herd[i + 4], herd[i + 5], o.wide, o.long, n);
      if (deep) seen(deep, n.x, n.z, herd[i + 6], herd[i + 7], k < KINDS.length ? SPEC[KINDS[k]].mass : Infinity);
    }
  }
  if (craft) {
    for (let i = 0; i < craft.length; i += EACH_NEAR) {
      const o = BULK[craft[i]];
      const by = craft[i + 2];
      const far = s.long + s.wide + o.long + o.wide;
      if (
        Math.abs(craft[i + 1] - x) > far ||
        Math.abs(craft[i + 3] - z) > far ||
        low >= by + Math.min(2, o.high) ||
        high <= by + o.low
      )
        continue;
      const deep = meet(x, z, yaw, s.wide, s.long, craft[i + 1], craft[i + 3], craft[i + 4], o.wide, o.long, n);
      if (deep) seen(deep, n.x, n.z, craft[i + 5], craft[i + 6], o.mass * 4);
    }
  }
  // Toys, and whatever else somebody has set out for the match, are all as good as round.
  const field = fieldOf(w);
  const about = strewn(w);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  for (const a of s.posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    const round = (tx: number, tz: number, r: number, foot: number, top: number) => {
      const dx = px - tx;
      const dz = pz - tz;
      const reach = r + s.post;
      const d2 = dx * dx + dz * dz;
      if (d2 >= reach * reach || y + STEP >= top || high <= foot) return;
      const d = Math.sqrt(d2) || 0.01;
      seen(reach - d, dx / d, dz / d, 0, 0, Infinity, true);
    };
    for (const t of field?.near(px, pz) ?? []) {
      for (const [tx, tz, r, tall] of t.rounds) round(tx, tz, r, t.y, t.y + tall);
    }
    for (const o of about) {
      if (Math.abs(o.x - px) < 2.5 && Math.abs(o.z - pz) < 2.5) round(o.x, o.z, o.r, o.y0, o.y1);
    }
  }
  return worst;
}
/** Craft as Near has them. */
export const listed = (all: readonly Drive[], x: number, y: number, z: number, far: number): number[] =>
  all.flatMap(q =>
    Math.abs(q.x - x) < far && Math.abs(q.z - z) < far && Math.abs(q.y - y) < 6
      ? [CRAFT.indexOf(q.kind), q.x, q.y, q.z, q.yaw, q.vx, q.vz]
      : [],
  );
