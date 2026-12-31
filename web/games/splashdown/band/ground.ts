// What the island is like where something is to be left or somebody is to sit: the floor there, what is in the way, and
// somewhere near by with room for it.
import { angle } from '../../../kit/math.ts';
import { finish } from '../../../kit/steps.ts';
import { fits } from '../../../engine/body.ts';
import type { Placed } from '../../../engine/level.ts';
import { cast, lieAt, sees, waterAt, type World } from '../../../engine/world.ts';
import { taken } from '../folk/ground.ts';
import { level as flat } from '../parklife/ground.ts';
import { chartOf } from '../chart.ts';
import { onTrack } from '../railway/line.ts';

/** What a piece is turned by, in radians. */
export const QUARTER = Math.PI / 2;
export type Place = { x: number; y: number; z: number };
/** Something that is in the way, for `r` metres round. */
export type Clutter = { x: number; z: number; r: number };

/** The yaw that looks along a way. */
export const toward = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** All the island's pieces of a kind. */
export const named = (w: World, name: string) => chartOf(w).pieces.filter(p => p.piece === name);
/** How high up a piece was put. */
export const lies = (w: World, p: Placed) => lieAt(w, p.x, p.z) + (p.y ?? 0);
/** The floor under a spot, no more than `down` metres below `y`. */
export function floor(w: World, x: number, y: number, z: number, down = 3): number | null {
  const h = cast(w, x, y, z, 0, -1, 0, down);
  return h && h.dist > 1e-4 ? h.y : null;
}
/** Whether the sea is within a few steps. */
export function ashore(w: World, x: number, z: number) {
  for (let a = 0; a < 6.2; a += 0.78) {
    if (waterAt(w, x + Math.sin(a) * 9, -0.9, z + Math.cos(a) * 9) !== undefined) return true;
  }
  return false;
}

type Box = World['boxes'][number];
/** Whatever of the island's own can be walked through, by the PATCH metres it is over. */
const airy = new WeakMap<object, Map<number, Box[]>>();
const PATCH = 8;
const patch = (i: number, k: number) => i * 4096 + k;
/** Boxes gone through between one step and the next, where all of an island's are. */
export const BOXES = 2048;
const airyOf = (own: World) => airy.get(own.terrain) ?? finish(airyInSteps(own));
/** The same, a little at a time. */
export function* airyInSteps(own: World): Generator<void, Map<number, Box[]>> {
  const had = airy.get(own.terrain);
  if (had) return had;
  const all = new Map<number, Box[]>();
  for (const [n, b] of own.boxes.entries()) {
    if (n % BOXES === BOXES - 1) yield;
    if (!b.deco || b.y1 - b.y0 <= 0.2) continue;
    for (let i = Math.floor(b.x0 / PATCH); i * PATCH < b.x1; i++) {
      for (let k = Math.floor(b.z0 / PATCH); k * PATCH < b.z1; k++) {
        const there = all.get(patch(i, k));
        if (there) there.push(b);
        else all.set(patch(i, k), [b]);
      }
    }
  }
  airy.set(own.terrain, all);
  return all;
}
/**
 * Whether something is there that can be walked through but would be in their face, such as standing corn. The room a
 * `form` takes is not, being mostly air.
 */
function grown(w: World, { x, y, z }: Place, room: number): boolean {
  const own = w.under ?? w;
  const near = (b: Box) =>
    !b.form &&
    b.x0 < x + room &&
    b.x1 > x - room &&
    b.z0 < z + room &&
    b.z1 > z - room &&
    b.y0 < y + 1.8 &&
    b.y1 > y + 0.35;
  const all = airyOf(own);
  for (let i = Math.floor((x - room) / PATCH); i * PATCH < x + room; i++) {
    for (let k = Math.floor((z - room) / PATCH); k * PATCH < z + room; k++) {
      if (all.get(patch(i, k))?.some(near)) return true;
    }
  }
  // What was put up for the match comes after all the island's.
  for (let i = own.boxes.length; i < w.boxes.length; i++) {
    if (w.boxes[i].deco && near(w.boxes[i])) return true;
  }
  return false;
}

/** How many places are tried before it is given up. */
const TRIES = 90;
type Wanted = {
  /** Between how many metres from there, and with how many metres round it. */
  near: number;
  far: number;
  room: number;
  /** What to keep clear of. */
  not: readonly Clutter[];
};
/**
 * Somewhere level near a place, that can be seen from it, off the railway line and with nothing in it that is
 * anybody's.
 */
export function spare(
  w: World,
  x: number,
  z: number,
  { near, far, room, not }: Wanted,
  rnd: () => number,
): Place | null {
  const g = floor(w, x, lieAt(w, x, z) + 2.4, z, 4);
  if (g === null) return null;
  for (let n = 0; n < TRIES; n++) {
    const a = rnd() * Math.PI * 2;
    const d = near + (far - near) * Math.sqrt(rnd());
    const px = x + Math.sin(a) * d;
    const pz = z + Math.cos(a) * d;
    const y = floor(w, px, g + 1.7, pz, 3.4);
    if (y === null) continue;
    const at = { x: px, y, z: pz };
    if (claimed(w, at, room, not) || !flat(w, at, room) || taken(w, px, y, pz)) continue;
    if (sees(w, x, g + 1.5, z, px, y + 1.2, pz) && !grown(w, at, room)) return at;
  }
  return null;
}
/** Whether something else has a place already: the railway, whatever is to be kept clear of, or what is to be found. */
const claimed = (w: World, { x, y, z }: Place, room: number, not: readonly Clutter[]) =>
  onTrack(w, x, y, z, room) ||
  not.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + room) ** 2) ||
  chartOf(w).loot.some(l => Math.abs(l[0] - x) < 1.1 && Math.abs(l[2] - z) < 1.1 && Math.abs(l[1] - y) < 2);

/**
 * Which way something three metres long can be laid out from there under an open sky, or null if there is none: as near
 * as it can be to away from the middle of the island.
 */
export function outward(w: World, { x, y, z }: Place): number | null {
  if (cast(w, x, y + 1.9, z, 0, 1, 0, 9)) return null;
  for (let n = 0; n < 12; n++) {
    const yaw = angle(toward(x, z) + (Math.ceil(n / 2) * (n & 1 ? 1 : -1) * Math.PI) / 6);
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    if (
      [-0.35, 0, 0.35].every(side => !cast(w, x - dz * side, y + 0.75, z + dx * side, dx, 0, dz, 3.7)) &&
      [1.2, 2.2, 3.1].every(d => {
        const g = floor(w, x + dx * d, y + 1.2, z + dz * d, 1.8);
        return g !== null && Math.abs(g - y) < 0.3;
      })
    )
      return yaw;
  }
  return null;
}
/** Against a wall inside a piece, where there is no room for anybody else. */
export function indoors(w: World, p: Placed, x: number, z: number): Place | null {
  const y = floor(w, x, lies(w, p) + 1.8, z, 2.6);
  return y !== null && fits(w, x, y + 0.03, z) ? { x, y, z } : null;
}
