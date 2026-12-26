// Finds a scene for some of the small animals at the start of a match, on the server: a few kinds of the eight, each in
// the sort of place it belongs, clear of everything else, and somewhere people come by.
import { shuffle } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import { standsOf } from '../parklife/stand.ts';
import { CLEARINGS, LOOT, PLACES } from '../places.ts';
import { inTheWay } from '../railway/line.ts';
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
function suits(w: World, l: Land, kind: number, k: Kind, x: number, z: number, rnd: () => number): number | null {
  const c = cellAt(l, x, z);
  const room = ROOM[kind];
  if (
    c < 0 ||
    depthAt(l, c) ||
    l.head[c] < (kind === KID ? 60 : 36) ||
    (k.on.length && !k.on.includes(l.of[c])) ||
    (!k.on.length && l.of[c] === SAND) ||
    inTheWay(x, l.y[c], z, room + 1)
  )
    return null;
  // Level and dry all round, with nothing growing in it.
  const y = l.y[c];
  const r = Math.ceil(room - 0.6);
  for (let a = -r; a <= r; a++) {
    for (let b = -r; b <= r; b++) {
      if (a * a + b * b > room * room) continue;
      const o = cellAt(l, x + a, z + b);
      if (
        o < 0 ||
        Math.abs(l.y[o] - y) > 0.02 ||
        l.thick[o] ||
        l.head[o] < 24 ||
        (depthAt(l, o) && kind !== DUCK) ||
        isRoad(w, x + a, z + b)
      )
        return null;
    }
  }
  if (kind === DOG || kind === DUCK || kind === CRAB) {
    const most = kind === DUCK ? 3.2 : kind === DOG ? 11 : 26;
    let best: number | null = null;
    let near = Infinity;
    for (const yaw of EIGHT) {
      const d = shore(l, x, y, z, yaw, most);
      if (d < near) {
        near = d;
        best = yaw;
      }
    }
    // Its row of ducklings goes along the shore, and a boat isn't left where the tide has it.
    return best !== null && (kind === DUCK ? near > 0.9 : near > room + 0.5) ? best : null;
  }
  return EIGHT[Math.floor(rnd() * 8)] + (rnd() - 0.5) * 0.5;
}
/** `taken` is whatever else is about, and `only` the kinds there may be, for tests and for looking at one. */
export function deal(w: World, rnd: () => number, taken: readonly Taken[] = [], only?: readonly number[]): Dealt[] {
  const l = landOf(w);
  const out: Dealt[] = [];
  const kinds = shuffle(only ?? KINDS.map((_, i) => i), rnd);
  const from = [...LOOT, ...CLEARINGS];
  const busy: Taken[] = [
    ...taken,
    ...strewn(w).map(({ x, z, r }) => ({ x, z, room: r })),
    ...(w.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...standsOf(w).flatMap(s => (s ? [{ x: s.x, z: s.z, room: 2.2 }] : [])),
    ...(w.marks ?? []).map(({ x, z }) => ({ x, z, room: MARK })),
    ...LOOT.map(([x, , z]) => ({ x, z, room: LOOSE })),
  ];
  for (const kind of kinds) {
    if (out.length >= MANY) break;
    const k = KINDS[kind];
    const round = k.near ? PLACES.filter(p => k.near!.includes(p.name)) : null;
    const spots = from.filter(([x, , z]) =>
      round
        ? round.some(p => Math.hypot(p.x - x, p.z - z) < p.r)
        : ABOUT.some(([a, b]) => k.on.includes(l.of[cellAt(l, x + a, z + b)])),
    );
    for (let i = 0; i < TRIES && spots.length; i++) {
      const [sx, sy, sz] = spots[Math.floor(rnd() * spots.length)];
      const a = rnd() * 6.283;
      const d = NEAR + rnd() * (FAR - NEAR);
      const x = Math.floor(sx + Math.sin(a) * d) + 0.5;
      const z = Math.floor(sz + Math.cos(a) * d) + 0.5;
      const c = cellAt(l, x, z);
      if (c < 0 || Math.abs(l.y[c] - sy) > 6 || Math.abs(x) > w.w / 2 - 8 || Math.abs(z) > w.d / 2 - 8) continue;
      if (kind === RACCOON ? l.wide[c] < 1 : l.of[c] === OTHER) continue;
      const yaw = suits(w, l, kind, k, x, z, rnd);
      if (
        yaw === null ||
        busy.some(b => Math.abs(b.x - x) < b.room + ROOM[kind] && Math.abs(b.z - z) < b.room + ROOM[kind]) ||
        out.some(o => Math.hypot(o.x - x, o.z - z) < APART) ||
        !route(l, FEET, sx, sz, x, z)
      )
        continue;
      const coat = rnd() < ODD ? k.coats - 1 : Math.floor(rnd() * (k.coats - 1));
      out.push({
        kind,
        look: lookOf(kind, coat, Math.floor(rnd() * k.trims), Math.floor(rnd() * k.names.length)),
        x,
        y: l.y[c],
        z,
        yaw,
      });
      break;
    }
  }
  return out;
}
