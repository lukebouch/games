// Who lives where in the sea: in the open, a patch at a time, and in and about the pieces on its bed.
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import { HOMES, type Home } from '../pieces/homes.ts';
import { lurker, scuttler } from './life-crawlers.ts';
import type { Try } from './life-dwellers.ts';
import type { FishKind } from './life-fish.ts';
import { eels, jellies, steeds } from './life-hangers.ts';
import { depthAt, roofed } from './life-paths.ts';
import { glider, lamplit, paddler, worrier } from './life-roamers.ts';
import { cloud, shoal } from './life-shoals.ts';

type ShoalWish = Parameters<typeof shoal>[0];
/** What a shoal is wherever it lives. */
type School = Omit<ShoalWish, 'x' | 'z' | 'seed'>;
/** Where something lives, and the number that all there is about it comes from. */
type At = { x: number; z: number; seed: number };

// ---- The open sea
/** How wide a patch of open sea is that has its own inhabitants, in metres. */
export const PATCH = 24;
/** The shoals of the open sea: by chance the first that is up to its number, in water over so deep. */
const SCHOOLS: readonly { upTo: number; over: number; school: School }[] = [
  {
    upTo: 0.3,
    over: 0,
    school: {
      kind: 'fusilier',
      n: 46,
      speed: 1.9,
      long: 8,
      tight: 0.75,
      r: 14,
      low: 1.6,
      high: 7,
      wide: 0.7,
      tall: 0.5,
    },
  },
  {
    upTo: 0.52,
    over: 6,
    school: {
      kind: 'silver',
      n: 130,
      speed: 0.8,
      long: 0.5,
      tight: 0.95,
      r: 8,
      low: 2.4,
      high: 7,
      wide: 1.5,
      tall: 1.2,
      ball: true,
      far: 40,
    },
  },
  {
    upTo: 0.72,
    over: 0,
    school: { kind: 'tang', n: 16, speed: 0.9, long: 4, tight: 0.7, r: 10, low: 0.8, high: 3.4, wide: 0.5, tall: 0.4 },
  },
  {
    upTo: 0.92,
    over: 0,
    school: { kind: 'sergeant', n: 18, speed: 0.8, long: 4, tight: 0.8, r: 9, low: 1, high: 5, wide: 0.5, tall: 0.4 },
  },
];
const BARRACUDAS: School = {
  kind: 'barracuda',
  n: 7,
  speed: 1.1,
  long: 7,
  tight: 0.9,
  r: 15,
  low: 3,
  high: 9,
  wide: 0.9,
  tall: 0.5,
  far: 44,
};

/** Everyone who lives in a patch of open sea: what there is depends on how deep it is, and chance. */
export function patch(w: World, i: number, j: number): Try[] {
  const r = (n: number) => hash(i * 7 + n, j, 401);
  const x = (i + 0.2 + 0.6 * r(1)) * PATCH;
  const z = (j + 0.2 + 0.6 * r(2)) * PATCH;
  const d = depthAt(w, x, z);
  if (d < 1.2 || roofed(w, x, z)) return [];
  const at = { x, z, seed: Math.floor(r(0) * 9000) };
  const all: Try[] = [];
  if (r(3) < 0.5) all.push(scuttler({ ...at, r: 8 }));
  if (d < 2.4) return all;
  if (r(4) < 0.5) all.push(eels(at));
  if (d > 3.4) all.push(...swimmers(at, d, r));
  if (d > 8 && r(10) < 0.4) all.push(jellies({ ...at, seed: at.seed + 6, r: 6, n: 6, size: 1.15, open: true }));
  if (d > 9.5 && r(11) < 0.14) all.push(manta({ ...at, seed: at.seed + 7 }));
  return all;
}
/** Those that need room to swim, in water `d` deep. `r` is that patch's chances. */
function swimmers(at: At, d: number, r: (n: number) => number): Try[] {
  const { seed } = at;
  const all: Try[] = [];
  // One shoal or another, now and then two.
  const found = SCHOOLS.find(q => r(5) < q.upTo && d > q.over);
  if (found) all.push(shoal({ ...at, ...found.school }));
  if (r(6) < 0.22 && d > 5) all.push(shoal({ ...at, ...BARRACUDAS, seed: seed + 1 }));
  if (r(7) < 0.3) all.push(stingray({ ...at, seed: seed + 2 }, 0.8 + 0.4 * r(20)));
  else if (r(7) < 0.42 && d > 5) all.push(eagleRays({ ...at, seed: seed + 3 }));
  if (r(8) < 0.18)
    all.push(paddler({ ...at, seed: seed + 4, size: 1.1, speed: 0.8, r: 12, low: 1.2, high: 9, wide: 0.9, tall: 0.5 }));
  if (r(9) < 0.12) all.push(worrier({ ...at, seed: seed + 5, r: 5, low: 0.7, high: 2.5, wide: 0.45, tall: 0.35 }));
  return all;
}
const stingray = (at: At, size: number) =>
  glider({ ...at, is: 'sting', size, speed: 1, r: 12, low: 0.4, high: 0.9, wide: 0.8, tall: 0.25 });
const eagleRays = (at: At) =>
  glider({ ...at, is: 'eagle', size: 1, speed: 1.7, n: 3, r: 16, low: 1.6, high: 6, wide: 1.1, tall: 0.45 });
const manta = (at: At) =>
  glider({ ...at, is: 'manta', size: 2.5, speed: 1.6, r: 18, low: 3.4, high: 9, wide: 2, tall: 0.8, far: 60 });

// ---- The pieces on the sea bed
/** Somewhere that something lives: `r` metres to its sides and `h` high, standing at `y`. */
export type Place = { x: number; y: number; z: number; r: number; h: number; kind: Home };
/** One of those with what its inhabitants go by. */
type Lot = Place & {
  at: At;
  /** Which of the world's places it is. */ id: number;
  /** Down where there is little light. */ dim: boolean;
};
/** Everyone who lives in or about each kind of piece. */
const ABOUT: Readonly<Record<Home, (q: Lot) => Try[]>> = {
  reef: aboutReef,
  anemone: ({ at, y }) => [cloud({ ...at, kind: 'clown', n: 4, r: 0, high: 0.55, wide: 0.75, exact: y + 0.25 })],
  kelp: aboutKelp,
  arch: aboutArch,
  bones: aboutBones,
  clam: ({ at, y, h }) => [
    cloud({ ...at, kind: 'anthias', n: 9, r: 0, high: 0.8, wide: 1, exact: y + h + 0.5 }),
    steeds({ ...at, r: 3, n: 2 }),
    scuttler({ ...at, r: 4 }),
  ],
  smoke: ({ at }) => [scuttler({ ...at, r: 4, pale: true })],
  cave: aboutCave,
};
/** Everyone who lives in or about one of the pieces on the sea bed. `id` is which of them it is. */
export const about = (w: World, q: Place, id: number): Try[] =>
  ABOUT[q.kind]({ ...q, id, at: { x: q.x, z: q.z, seed: 9001 + id * 17 }, dim: depthAt(w, q.x, q.z) > 11 });

/** A reef no wider than this to a side has fewer about it, in metres. */
const SMALL = 7;
function aboutReef(q: Lot): Try[] {
  const { at, r, id } = q;
  const { seed } = at;
  const small = r < SMALL;
  return [
    ...reefClouds(q),
    ...reefShoals(q),
    ...(small ? [] : bigReefShoals(q)),
    steeds({ ...at, r: r * 0.8, n: small ? 2 : 4 }),
    scuttler({ ...at, r }),
    scuttler({ ...at, seed: seed + 6, r }),
    worrier({ ...at, seed: seed + 7, r: r * 0.6, low: 0.7, high: 3, wide: 0.42, tall: 0.35 }),
    ...(id % 2 === 0 ? [lurker({ ...at, r })] : []),
  ];
}
function reefClouds({ at, r, dim }: Lot): Try[] {
  const kindOf = (i: number): FishKind => {
    if (dim && i % 3 === 1) return 'lantern';
    return i % 4 === 3 ? 'sergeant' : 'anthias';
  };
  return Array.from({ length: Math.min(12, Math.round(2 + r * 0.6)) }, (_, i) =>
    cloud({
      ...at,
      seed: at.seed + i,
      kind: kindOf(i),
      n: i % 4 === 3 ? 9 : 24,
      r: r * 0.9,
      high: 1.1,
      wide: 1.3,
      far: 32,
    }),
  );
}
function reefShoals({ at, r }: Lot): Try[] {
  const { seed } = at;
  return [
    shoal({
      ...at,
      kind: 'tang',
      n: r < SMALL ? 10 : 24,
      speed: 0.9,
      long: 4.5,
      tight: 0.7,
      r: r + 1.5,
      low: 0.7,
      high: 4,
      wide: 0.45,
      tall: 0.4,
    }),
    shoal({
      ...at,
      seed: seed + 1,
      kind: 'idol',
      n: 7,
      speed: 0.6,
      long: 2.4,
      tight: 0.6,
      r: r * 0.8,
      low: 0.9,
      high: 4.6,
      wide: 0.45,
      tall: 0.45,
    }),
    shoal({
      ...at,
      seed: seed + 2,
      kind: 'parrot',
      n: 4,
      speed: 0.7,
      long: 5,
      tight: 0.6,
      r,
      low: 0.8,
      high: 3,
      wide: 0.5,
      tall: 0.4,
    }),
    shoal({
      ...at,
      seed: seed + 3,
      kind: 'angel',
      n: 2,
      speed: 0.55,
      long: 1.4,
      tight: 0.5,
      r: r * 0.7,
      low: 1,
      high: 4,
      wide: 0.5,
      tall: 0.45,
    }),
  ];
}
function bigReefShoals({ at, r }: Lot): Try[] {
  const { seed } = at;
  return [
    shoal({
      ...at,
      seed: seed + 4,
      kind: 'fusilier',
      n: 54,
      speed: 1.8,
      long: 10,
      tight: 0.75,
      r: r + 3,
      low: 3.4,
      high: 8,
      wide: 0.8,
      tall: 0.5,
    }),
    shoal({
      ...at,
      seed: seed + 5,
      kind: 'grouper',
      n: 1,
      speed: 0.45,
      long: 0.1,
      tight: 0.1,
      r,
      low: 0.8,
      high: 2.4,
      wide: 0.7,
      tall: 0.5,
      far: 40,
    }),
  ];
}
function aboutKelp({ at, r, h }: Lot): Try[] {
  const { seed } = at;
  return [
    shoal({
      ...at,
      kind: 'silver',
      n: 110,
      speed: 1,
      long: 9,
      tight: 0.8,
      r: r * 0.9,
      low: 1,
      high: h * 0.8,
      wide: 0.6,
      tall: 0.45,
    }),
    shoal({
      ...at,
      seed: seed + 1,
      kind: 'tang',
      n: 18,
      speed: 0.7,
      long: 4,
      tight: 0.8,
      r: r * 0.7,
      low: 0.9,
      high: h * 0.6,
      wide: 0.5,
      tall: 0.4,
    }),
    steeds({ ...at, r: r * 0.7, n: 5 }),
    paddler({ ...at, seed: seed + 2, size: 1, speed: 0.7, r: r + 2, low: 1.4, high: h, wide: 0.8, tall: 0.45 }),
    scuttler({ ...at, r }),
    lurker({ ...at, r }),
  ];
}
function aboutArch({ at, x, y, z, r, h }: Lot): Try[] {
  const { seed } = at;
  return [
    shoal({
      ...at,
      kind: 'fusilier',
      n: 48,
      speed: 1.6,
      long: 10,
      tight: 0.7,
      r: r * 1.3 + 4,
      low: 1.2,
      high: h,
      wide: 0.7,
      tall: 0.5,
      by: [x, y + h * 0.36, z],
    }),
    shoal({
      ...at,
      seed: seed + 1,
      kind: 'grouper',
      n: 1,
      speed: 0.4,
      long: 0.1,
      tight: 0.1,
      r: r + 1,
      low: 0.7,
      high: 1.6,
      wide: 0.6,
      tall: 0.45,
      by: [x, y + 1.1, z],
      far: 40,
    }),
    lurker({ ...at, r: r + 1 }),
    worrier({ ...at, seed: seed + 2, r: r * 0.7, low: 0.7, high: 2.5, wide: 0.42, tall: 0.35 }),
  ];
}
function aboutBones({ at, r, h, dim }: Lot): Try[] {
  const { seed } = at;
  return [
    shoal({
      ...at,
      kind: dim ? 'lantern' : 'sergeant',
      n: 18,
      speed: 0.7,
      long: 5,
      tight: 0.7,
      r: r * 0.7,
      low: 0.8,
      high: h * 0.7,
      wide: 0.42,
      tall: 0.35,
    }),
    scuttler({ ...at, r: r * 0.7, pale: true }),
    scuttler({ ...at, seed: seed + 1, r: r * 0.7 }),
    scuttler({ ...at, seed: seed + 2, r: r * 0.7 }),
    lurker({ ...at, r: r * 0.5 }),
    shoal({
      ...at,
      seed: seed + 3,
      kind: 'barracuda',
      n: 5,
      speed: 0.9,
      long: 6,
      tight: 0.8,
      r: r + 2,
      low: 3,
      high: 8,
      wide: 0.8,
      tall: 0.5,
      far: 44,
    }),
  ];
}
function aboutCave({ at, r, id }: Lot): Try[] {
  const all = [
    shoal({
      ...at,
      kind: 'lantern',
      n: 16,
      speed: 0.5,
      long: 3,
      tight: 0.7,
      r: r * 0.7,
      low: 0.6,
      high: 2.6,
      wide: 0.4,
      tall: 0.3,
    }),
    jellies({ ...at, r: r * 0.7, n: 3, size: 0.5, low: 1.6 }),
  ];
  if (id % 2) all.push(lamplit({ ...at, speed: 0.4, r: r * 0.6, low: 0.7, high: 2.2, wide: 0.45, tall: 0.45 }));
  return all;
}

/** Where the pieces say something lives (pieces/homes.ts). */
export function homesIn(w: World): Place[] {
  const kinds = new Map(Object.entries(HOMES).map(([k, c]) => [c as string, k as Home]));
  return w.boxes.flatMap(b => {
    const kind = b.hide ? kinds.get(b.c) : undefined;
    if (!kind) return [];
    const r = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2;
    return [{ kind, x: (b.x0 + b.x1) / 2, y: b.y0, z: (b.z0 + b.z1) / 2, r, h: b.y1 - b.y0 }];
  });
}
