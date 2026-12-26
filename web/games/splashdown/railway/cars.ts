// What the train is made of: how long each car is, where it goes in the train, and what of it is solid. Each is a
// little world of its own, x to its right and -z the way the engine faces, with the rails' bed at 0, so that people
// walk about in it just as they do on the ground.
import { indexWorld, type Box, type Ladder, type World, type WorldData } from '../../../engine/world.ts';
import { LENGTH, newOn, on, wrap, type On } from './line.ts';
import { newNow, type Now, type Plan } from './plan.ts';

export const KINDS = ['engine', 'tender', 'coach', 'wagon', 'freight', 'caboose'] as const;
export type Kind = (typeof KINDS)[number];
/**
 * Half how long each is, and how far ahead of the middle of the train its own middle is. The coach, the wagon and the
 * freight car are what stands along a platform.
 */
export const CARS: readonly { kind: Kind; half: number; ahead: number }[] = [
  { kind: 'engine', half: 3.3, ahead: 20.3 },
  { kind: 'tender', half: 1.9, ahead: 14.7 },
  { kind: 'coach', half: 4.4, ahead: 7.5 },
  { kind: 'wagon', half: 3.3, ahead: -1.1 },
  { kind: 'freight', half: 3.3, ahead: -8.6 },
  { kind: 'caboose', half: 3, ahead: -15.8 },
];
/** From the middle of the train to the tip of its cowcatcher, and to its tail. */
export const NOSE = 24.6;
export const TAIL = 19;
/** Half how wide it is, and how far out its lowest steps reach. */
export const SIDE = 1.3;
export const BOARD = 1.6;
/** How high its floors and its flat roofs are over the bed. */
export const FLOOR = 1.1;
export const ROOF = 3.3;
/** How much of either end of a car can be stepped up onto, in metres. */
export const END = 1.05;
/** Where the bell and the whistle are on the engine. */
export const BELL = { x: 0, y: 3.15, z: -1.35 };
export const WHISTLE = { x: 0.3, y: 3.1, z: 0.75 };

/** Where things for the taking lie in the freight car. */
export const STOWED: readonly (readonly [x: number, y: number, z: number])[] = [
  [-0.75, FLOOR, -2.35],
  [0.75, FLOOR, -2.35],
  [-0.75, FLOOR, 2.35],
  [0.75, FLOOR, 2.35],
];

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  x0,
  y0,
  z0,
  x1,
  y1,
  z1,
  c: '#000000',
});
const both = [-1, 1];
/** The floor of a car, out over the gap to the next, and the steps up to it at the ends that have them. */
const deck = (half: number, ends = both) => [
  box(-SIDE, 0.55, -half, SIDE, FLOOR, half),
  ...both.map(e => box(-0.55, FLOOR - 0.12, e * half - 0.65, 0.55, FLOOR, e * half + 0.65)),
  ...ends.flatMap(e =>
    both.map(s => {
      const z = e * (half - END / 2);
      return box(s > 0 ? SIDE : -BOARD, 0.3, z - END / 2, s > 0 ? BOARD : -SIDE, 0.55, z + END / 2);
    }),
  ),
];
type Span = readonly [from: number, to: number];
/** A wall along one side from one place to another, open between `sill` and `head` but for the posts. */
const side = (s: number, [z0, z1]: Span, [sill, head]: Span, posts: readonly number[]) => {
  const a = s > 0 ? SIDE - 0.12 : -SIDE;
  const b = a + 0.12;
  return [
    box(a, FLOOR, z0, b, sill, z1),
    box(a, head, z0, b, ROOF - 0.1, z1),
    ...posts.map(z => box(a, sill, z - 0.09, b, head, z + 0.09)),
  ];
};
/** A wall across it at `z` with a door in the middle. */
const DOOR = 0.55;
const crosswall = (z: number) => [
  ...both.map(s => box(s > 0 ? DOOR : -SIDE, FLOOR, z - 0.06, s > 0 ? SIDE : -DOOR, ROOF - 0.1, z + 0.06)),
  box(-DOOR, FLOOR + 2.02, z - 0.06, DOOR, ROOF - 0.1, z + 0.06),
];
const roof = (z0: number, z1: number, W = SIDE + 0.12) => box(-W, ROOF - 0.1, z0, W, ROOF, z1);
/** The roof over a platform at either end, with a gap on one side for whoever climbs up. */
const hatch = (e: number, z0: number, z1: number) =>
  box(
    e > 0 ? -SIDE - 0.12 : -0.45,
    ROOF - 0.1,
    Math.min(e * z0, e * z1),
    e > 0 ? 0.45 : SIDE + 0.12,
    ROOF,
    Math.max(e * z0, e * z1),
  );
/** The rows of seats down the coach, by the front of each. */
export const SEATS = [-2.9, -1.75, -0.6, 0.55, 1.7];

const ladders: Record<Kind, Ladder[]> = { engine: [], tender: [], coach: [], wagon: [], freight: [], caboose: [] };
/** Rungs up a side near an end, from the step to the roof, and up the end of a car over its platform. */
const rungs = (x: number, z: number, nx: number, nz: number, y0 = 0.3): Ladder => ({
  x0: x - (nx ? 0.06 : 0.3),
  x1: x + (nx ? 0.06 : 0.3),
  z0: z - (nz ? 0.06 : 0.3),
  z1: z + (nz ? 0.06 : 0.3),
  y0,
  y1: ROOF + 0.05,
  nx,
  nz,
});
for (const s of both) {
  ladders.freight.push(rungs(s * (SIDE + 0.02), 2.75, s, 0), rungs(s * (SIDE + 0.02), -2.75, s, 0));
}
ladders.caboose.push(rungs(0.9, 1.98, 0, 1, FLOOR));
ladders.coach.push(rungs(0.9, 3.38, 0, 1, FLOOR), rungs(-0.9, -3.38, 0, -1, FLOOR));

export const SOLID: Record<Kind, Box[]> = {
  engine: [
    box(-SIDE, 0.35, -3.1, SIDE, 1.25, 3.3),
    box(-1.15, 0.1, -4.2, 1.15, 0.95, -3.1),
    box(-0.55, FLOOR, 3.2, 0.55, 1.25, 3.8),
    box(-0.74, 1.25, -2.95, 0.74, 2.55, 1.2),
    box(-0.27, 2.55, -2.6, 0.27, 4, -2.05),
    box(-0.3, 2.55, -0.65, 0.3, 3, -0.05),
    box(-0.2, 2.55, 0.25, 0.2, 2.9, 0.65),
    // The cab: open at the back, with a doorway each side over the steps.
    ...both.flatMap(s => [
      box(s > 0 ? SIDE - 0.1 : -SIDE, 1.25, 1.2, s > 0 ? SIDE : 0.1 - SIDE, 2.15, 2.35),
      box(s > 0 ? SIDE - 0.1 : -SIDE, 2.15, 1.2, s > 0 ? SIDE : 0.1 - SIDE, 3.35, 1.32),
      box(s > 0 ? 0.74 : -SIDE, 1.25, 1.14, s > 0 ? SIDE : -0.74, 2.3, 1.26),
      box(s > 0 ? SIDE - 0.1 : -SIDE, 1.25, 3.2, s > 0 ? SIDE : 0.1 - SIDE, 3.35, 3.3),
      box(s > 0 ? SIDE : -BOARD, 0.3, 2.3, s > 0 ? BOARD : -SIDE, 0.6, 3.3),
    ]),
    box(-0.74, 2.55, 1.05, 0.74, 3.35, 1.26),
    box(-SIDE - 0.15, 3.35, 0.95, SIDE + 0.15, 3.5, 3.55),
  ],
  tender: [
    box(-SIDE, 0.35, -1.9, SIDE, FLOOR, 1.9),
    box(-0.55, FLOOR - 0.12, -2.4, 0.55, FLOOR, 2.55),
    box(-1.25, FLOOR, -1.35, 1.25, 2.1, 1.75),
  ],
  coach: [
    ...deck(4.4),
    ...both.flatMap(s =>
      side(s, [-3.32, 3.32], [FLOOR + 0.85, FLOOR + 1.7], [-3.23, -2.1, -0.95, 0.2, 1.35, 2.5, 3.23]),
    ),
    ...crosswall(-3.32),
    ...crosswall(3.32),
    roof(-3.36, 3.36),
    hatch(1, 3.36, 4.4),
    hatch(-1, 3.36, 4.4),
    box(-0.6, ROOF, -3.4, 0.6, ROOF + 0.2, 3.4),
    // Seats two by two, with their backs to the engine or not as it takes them, and rails round the platforms.
    ...both.flatMap(s =>
      SEATS.flatMap(z => [
        box(s > 0 ? 0.5 : -1.18, FLOOR, z, s > 0 ? 1.18 : -0.5, FLOOR + 0.42, z + 0.48),
        box(s > 0 ? 0.5 : -1.18, FLOOR + 0.42, z + 0.4, s > 0 ? 1.18 : -0.5, FLOOR + 0.98, z + 0.48),
      ]),
    ),
    ...both.flatMap(e =>
      both.map(s =>
        box(s > 0 ? 0.55 : -SIDE, FLOOR, e * 4.36 - 0.04, s > 0 ? SIDE : -0.55, FLOOR + 0.9, e * 4.36 + 0.04),
      ),
    ),
  ],
  wagon: [
    ...deck(3.3),
    ...both.flatMap(s => [box(s > 0 ? SIDE - 0.1 : -SIDE, FLOOR, -2.25, s > 0 ? SIDE : 0.1 - SIDE, FLOOR + 0.6, 2.25)]),
  ],
  freight: [
    ...deck(3.3),
    ...both.flatMap(s =>
      [
        [-3.24, -0.85],
        [0.85, 3.24],
      ]
        .map(([a, b]) => box(s > 0 ? SIDE - 0.12 : -SIDE, FLOOR, a, s > 0 ? SIDE : 0.12 - SIDE, ROOF - 0.1, b))
        .concat(box(s > 0 ? SIDE - 0.12 : -SIDE, FLOOR + 2.05, -0.85, s > 0 ? SIDE : 0.12 - SIDE, ROOF - 0.1, 0.85)),
    ),
    ...crosswall(-3.24),
    ...crosswall(3.24),
    roof(-3.36, 3.36, SIDE),
    box(-0.3, ROOF, -3.36, 0.3, ROOF + 0.06, 3.36),
  ],
  caboose: [
    ...deck(3),
    ...both.flatMap(s => side(s, [-2.94, 1.92], [FLOOR + 0.9, FLOOR + 1.6], [-2.85, -1.9, -1.1, 0.1, 0.9, 1.83])),
    ...crosswall(-2.94),
    ...crosswall(1.92),
    roof(-3.06, 1.96),
    hatch(1, 1.96, 3.06),
    // A lookout on the roof, a stove and a bunk, and the rail round the platform at the very back.
    box(-0.78, ROOF, -1.35, 0.78, ROOF + 0.85, 0.35),
    box(-1.18, FLOOR, -2.7, -0.66, FLOOR + 0.8, -2.2),
    box(0.62, FLOOR, -0.9, 1.18, FLOOR + 0.45, 0.9),
    ...both.map(s => box(s > 0 ? 0.55 : -SIDE, FLOOR, 2.92, s > 0 ? SIDE : -0.55, FLOOR + 0.9, 3)),
    box(-0.55, FLOOR, 2.92, 0.55, FLOOR + 0.9, 3),
  ],
};
const SIZE = 24;
function worldOf(kind: Kind, more: readonly Box[] = []): World {
  return indexWorld({
    name: '',
    w: SIZE,
    d: SIZE,
    terrain: { w: SIZE, d: SIZE, h: new Float64Array(SIZE * SIZE).fill(-20), cap: [], soil: [] },
    boxes: [...SOLID[kind], ...more],
    ladders: ladders[kind],
    water: [],
    lamps: [],
    flags: [],
    bases: [],
    ceiling: 40,
    sheer: true,
    palette: { azimuth: 0, elevation: 45 } as WorldData['palette'],
  } as Partial<WorldData> as WorldData);
}
/** What the wagon carries today, and what stands in the way in it. */
export const LOADS: readonly { is: string; boxes: readonly Box[] }[] = [
  {
    is: 'hay',
    boxes: [
      box(-1.1, FLOOR, -1.9, 0.35, FLOOR + 0.75, -0.4),
      box(-0.35, FLOOR, 0.5, 1.1, FLOOR + 0.75, 2),
      box(-1.1, FLOOR + 0.75, -1.5, -0.3, FLOOR + 1.45, -0.7),
    ],
  },
  {
    is: 'logs',
    boxes: [box(-1.1, FLOOR, -1.7, -0.1, FLOOR + 0.55, 2), box(-1.1, FLOOR + 0.55, -1.7, -0.6, FLOOR + 1.05, 2)],
  },
  {
    is: 'crates',
    boxes: [
      box(-1.05, FLOOR, -1.9, 0, FLOOR + 1, -0.85),
      box(0.1, FLOOR, 0.6, 1.1, FLOOR + 1, 1.6),
      box(-1.05, FLOOR, 0.9, -0.35, FLOOR + 0.7, 1.6),
    ],
  },
  {
    is: 'circus',
    boxes: [
      box(-1, FLOOR + 0.3, -1.6, 1, FLOOR + 0.55, 1.6),
      box(-1, FLOOR + 1.9, -1.6, 1, FLOOR + 2.1, 1.6),
      box(-1, FLOOR, -1.6, 1, FLOOR + 1.9, -1.5),
      box(-1, FLOOR, 1.5, 1, FLOOR + 1.9, 1.6),
      box(-1, FLOOR, -1.6, -0.9, FLOOR + 1.9, 1.6),
      box(0.9, FLOOR, -1.6, 1, FLOOR + 1.9, 1.6),
    ],
  },
  { is: 'boat', boxes: [box(-0.85, FLOOR + 0.25, -1.8, 0.85, FLOOR + 1.05, 1.9)] },
  {
    is: 'piano',
    boxes: [box(-1.05, FLOOR, -1.2, 0.2, FLOOR + 1.05, 0.5), box(0.45, FLOOR, -0.6, 0.95, FLOOR + 0.5, -0.1)],
  },
  { is: 'cow', boxes: [box(-0.4, FLOOR + 0.55, -0.95, 0.4, FLOOR + 1.4, 0.75)] },
];
export const LIVERIES = 6;
/** What is different about today's train, by the number the match dealt it. */
export const today = (seed: number) => ({
  load: Math.floor(seed / 5) % LOADS.length,
  livery: Math.floor(seed / 5 / LOADS.length) % LIVERIES,
});
/** One past the most the number is. */
export const SEEDS = 5 * LOADS.length * LIVERIES;
const plain = CARS.map(c => worldOf(c.kind));
const laden = LOADS.map(l => worldOf('wagon', l.boxes));
/** The cars as things to walk about in and shoot at, front to back. */
export const insides = (seed: number): readonly World[] =>
  plain.map((w, i) => (CARS[i].kind === 'wagon' ? laden[today(seed).load] : w));

/**
 * A car as it stands: the middle of it down on the bed, the way it faces, how much that rises, and how fast it goes
 * that way.
 */
export type Frame = { x: number; y: number; z: number; fx: number; fz: number; up: number; v: number };
export const newFrame = (): Frame => ({ x: 0, y: 0, z: 0, fx: 0, fz: -1, up: 0, v: 0 });
const a: On = newOn();
const b: On = newOn();
/** Each car goes by its two bogies, as a real one does, so it cuts a bend's corner a little. */
export function place(n: number, s: number, v: number, to: Frame): Frame {
  const c = CARS[n];
  const w = c.half * 0.62;
  on(s + c.ahead + w, a);
  on(s + c.ahead - w, b);
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const l = Math.sqrt(dx * dx + dz * dz);
  to.x = (a.x + b.x) / 2;
  to.y = (a.y + b.y) / 2;
  to.z = (a.z + b.z) / 2;
  to.fx = dx / l;
  to.fz = dz / l;
  to.up = (a.y - b.y) / l;
  to.v = v;
  return to;
}
/** The whole train at one tick, kept for whoever asks next. */
export type Train = { tick: number; now: Now; cars: Frame[] };
const KEPT = 24;
const kept = new WeakMap<Plan, Train[]>();
const newTrain = (): Train => ({ tick: -1, now: newNow(), cars: CARS.map(newFrame) });
export function trainAt(plan: Plan, tick: number): Train {
  let trains = kept.get(plan);
  if (!trains) kept.set(plan, (trains = Array.from({ length: KEPT }, newTrain)));
  const train = trains[((tick % KEPT) + KEPT) % KEPT];
  if (train.tick === tick) return train;
  train.tick = tick;
  plan.at(tick, train.now);
  for (let i = 0; i < CARS.length; i++) place(i, train.now.s, train.now.v, train.cars[i]);
  return train;
}
/** From the field to a car: x to its right, y over its bed and z behind its middle. */
export type Spot = { x: number; y: number; z: number };
export function into(f: Frame, x: number, y: number, z: number, to: Spot): Spot {
  const dx = x - f.x;
  const dz = z - f.z;
  const ahead = dx * f.fx + dz * f.fz;
  to.x = dz * f.fx - dx * f.fz;
  to.z = -ahead;
  to.y = y - f.y - ahead * f.up;
  return to;
}
export function outOf(f: Frame, x: number, y: number, z: number, to: Spot): Spot {
  to.x = f.x - f.fz * x - f.fx * z;
  to.y = f.y + y - z * f.up;
  to.z = f.z + f.fx * x - f.fz * z;
  return to;
}
/** The way a car faces, as a yaw. */
export const headOf = (f: Frame) => Math.atan2(-f.fx, -f.fz);
/** How much of a way over the field is to a car's right, and how much towards its back. */
export const across = (f: Frame, x: number, z: number) => z * f.fx - x * f.fz;
export const back = (f: Frame, x: number, z: number) => -(x * f.fx + z * f.fz);
/** The other way about: a speed in a car, to its right and its back, as one over the field. */
export function overField(f: Frame, right: number, back: number, to: { vx: number; vz: number }) {
  to.vx = -f.fz * right - f.fx * back;
  to.vz = f.fx * right - f.fz * back;
}
/** How far from the nose to a place on the line that is ahead of it the way it goes, or behind it if below 0. */
export const ahead = (t: Now, s: number) => {
  const d = t.d > 0 ? wrap(s - t.s - NOSE) : wrap(t.s - TAIL - s);
  return d > LENGTH / 2 ? d - LENGTH : d;
};
