// Finds a scene for some of the small animals at the start of a match, on the server: a few kinds of the eight, each in
// the sort of place it belongs, clear of everything else, and somewhere people come by.
import { shuffle } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import { standsOf } from '../parklife/stand.ts';
import { chartOf } from '../chart.ts';
import { onTrack } from '../railway/line.ts';
import { isRoad } from '../toys/place.ts';
import { strewn } from '../toys/toy.ts';
import { OTHER, SAND, cellAt, depthAt, landOf, route, type Land, type Needs } from '../wildlife/land.ts';
import { CRAB, DOG, DUCK, KID, KINDS, RACCOON, lookOf, type Kind } from './kinds.ts';
import { ROOM } from './scenes.ts';

/** Something else that has been put about, and how much room it takes, in metres. */
export type Taken = { x: number; z: number; room: number };
export type Dealt = { kind: number; look: number; x: number; y: number; z: number; yaw: number };
/**
 * How many kinds there are in a match, how far apart they are, in metres, and how likely the look hardly anybody sees
 * is.
 */
const MANY = 6;
const APART = 60;
const ODD = 0.07;
/** Tries at finding somewhere for a kind, and how far from where people go it may be, in metres. */
const TRIES = 6000;
const NEAR = 5;
const FAR = 24;
/** Metres kept, besides its own room, from anything to pick up, and from rides and the like. */
const LOOSE = 0.7;
const MARK = 2.6;
const STAND = 2.2;
/** And from the edge of the island. */
const EDGE = 8;
/** Somebody on foot. */
const FEET: Needs = { wide: 0, tall: 19, step: 0.62, wade: 0.4 };
/**
 * Where the ground is looked at round a spot people go to, in metres, to see whether there is any of the right sort
 * there.
 */
const ABOUT = [
  [0, 0],
  [11, 0],
  [-11, 0],
  [0, 11],
  [0, -11],
] as const;
const EIGHT = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** Metres to open water that way, or Infinity if there is none within `most`. */
function shore(l: Land, x: number, y: number, z: number, yaw: number, most: number): number {
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  for (let d = 1; d <= most; d += 0.5) {
    const c = cellAt(l, x + dx * d, z + dz * d);
    if (c < 0 || l.y[c] > y + 0.6) return Infinity;
    if (depthAt(l, c) > 0.1) {
      const on = cellAt(l, x + dx * (d + 2.5), z + dz * (d + 2.5));
      return on >= 0 && depthAt(l, on) > 0.25 && Math.abs(l.water[c] - y) < 1.2 ? d : Infinity;
    }
  }
  return Infinity;
}
/** Which way it would face there, or null if it won't do. */
function suits(w: World, l: Land, kind: number, x: number, z: number, rnd: () => number): number | null {
  const cell = cellAt(l, x, z);
  if (cell < 0 || !isItsGround(l, kind, cell) || onTrack(w, x, l.y[cell], z, ROOM[kind] + 1)) return null;
  const y = l.y[cell];
  if (!isLevel(w, l, kind, x, y, z)) return null;
  if (BY_WATER[kind] !== undefined) return toWater(l, kind, x, y, z);
  return EIGHT[Math.floor(rnd() * 8)] + (rnd() - 0.5) * 0.5;
}
/** Dry, with nothing low over it, and made of what its kind likes, or of anything but sand if that is all one to it. */
function isItsGround(l: Land, kind: number, cell: number): boolean {
  const { on } = KINDS[kind];
  const open = l.head[cell] >= (kind === KID ? 60 : 36);
  return open && !depthAt(l, cell) && (on.length ? on.includes(l.of[cell]) : l.of[cell] !== SAND);
}
/** Level and dry all round, with nothing growing in it. */
function isLevel(w: World, l: Land, kind: number, x: number, y: number, z: number): boolean {
  const room = ROOM[kind];
  const r = Math.ceil(room - 0.6);
  for (let a = -r; a <= r; a++) {
    for (let b = -r; b <= r; b++) {
      if (a * a + b * b > room * room) continue;
      const cell = cellAt(l, x + a, z + b);
      if (cell < 0 || Math.abs(l.y[cell] - y) > 0.02 || l.thick[cell] || l.head[cell] < 24) return false;
      if ((depthAt(l, cell) && kind !== DUCK) || isRoad(w, x + a, z + b)) return false;
    }
  }
  return true;
}
/** Those that wait by the water, facing it, and how far off it may be, in metres. */
const BY_WATER: Partial<Record<number, number>> = { [DOG]: 11, [DUCK]: 3.2, [CRAB]: 26 };
/** The way to the nearest water, unless there is none or it is too near. */
function toWater(l: Land, kind: number, x: number, y: number, z: number): number | null {
  let best: number | null = null;
  let near = Infinity;
  for (const yaw of EIGHT) {
    const d = shore(l, x, y, z, yaw, BY_WATER[kind]!);
    if (d < near) {
      near = d;
      best = yaw;
    }
  }
  // Its row of ducklings goes along the shore, and a boat isn't left where the tide has it.
  return near > (kind === DUCK ? 0.9 : ROOM[kind] + 0.5) ? best : null;
}

/** Everything there is no room beside: what else has been put about, and whatever is there to pick up or to ride. */
const takenBy = (w: World, taken: readonly Taken[]): Taken[] => [
  ...taken,
  ...strewn(w).map(({ x, z, r }) => ({ x, z, room: r })),
  ...(w.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
  ...standsOf(w).flatMap(s => (s ? [{ x: s.x, z: s.z, room: STAND }] : [])),
  ...(w.marks ?? []).map(({ x, z }) => ({ x, z, room: MARK })),
  ...chartOf(w).loot.map(([x, , z]) => ({ x, z, room: LOOSE })),
];
/** Where people go that has somewhere for that kind near it: by the places it likes, or on the ground it does. */
function spotsFor(w: World, l: Land, { near, on }: Kind) {
  const places = near && chartOf(w).places.filter(p => near.includes(p.like ?? p.name));
  return chartOf(w).havens.filter(([x, , z]) =>
    places
      ? places.some(p => Math.hypot(p.x - x, p.z - z) < p.r)
      : ABOUT.some(([a, b]) => on.includes(l.of[cellAt(l, x + a, z + b)])),
  );
}
/**
 * A step for each kind. `taken` is whatever else is about, and `only` the kinds there may be, for tests and for looking
 * at one.
 */
export function* deal(
  w: World,
  rnd: () => number,
  taken: readonly Taken[] = [],
  only?: readonly number[],
): Generator<void, Dealt[]> {
  const l = landOf(w);
  const all: Dealt[] = [];
  const kinds = shuffle(only ?? KINDS.map((_, i) => i), rnd);
  const busy = takenBy(w, taken);
  yield;
  /** Somewhere near one of those spots, if that will do. */
  const tries = (kind: number, [spotX, spotY, spotZ]: Point): Dealt | null => {
    const a = rnd() * 6.283;
    const d = NEAR + rnd() * (FAR - NEAR);
    const x = Math.floor(spotX + Math.sin(a) * d) + 0.5;
    const z = Math.floor(spotZ + Math.cos(a) * d) + 0.5;
    const cell = cellAt(l, x, z);
    if (cell < 0 || Math.abs(l.y[cell] - spotY) > 6) return null;
    if (Math.abs(x) > w.w / 2 - EDGE || Math.abs(z) > w.d / 2 - EDGE) return null;
    if (kind === RACCOON ? l.wide[cell] < 1 : l.of[cell] === OTHER) return null;
    const yaw = suits(w, l, kind, x, z, rnd);
    if (
      yaw === null ||
      busy.some(b => Math.abs(b.x - x) < b.room + ROOM[kind] && Math.abs(b.z - z) < b.room + ROOM[kind]) ||
      all.some(o => Math.hypot(o.x - x, o.z - z) < APART) ||
      !route(l, FEET, spotX, spotZ, x, z)
    )
      return null;
    const { coats, trims, names } = KINDS[kind];
    const coat = rnd() < ODD ? coats - 1 : Math.floor(rnd() * (coats - 1));
    const look = lookOf(kind, coat, Math.floor(rnd() * trims), Math.floor(rnd() * names.length));
    return { kind, look, x, y: l.y[cell], z, yaw };
  };
  for (const kind of kinds) {
    if (all.length >= MANY) break;
    yield;
    const spots = spotsFor(w, l, KINDS[kind]);
    for (let i = 0; i < TRIES && spots.length; i++) {
      if (i % 32 === 0) yield;
      const found = tries(kind, spots[Math.floor(rnd() * spots.length)]);
      if (!found) continue;
      all.push(found);
      break;
    }
  }
  return all;
}
type Point = readonly [x: number, y: number, z: number];
