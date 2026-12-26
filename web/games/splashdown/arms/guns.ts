// The odd guns, each for one thing: a blunderbuss for up close, a bouncer for round corners, a bubble blower to fill a
// place with, and a slingshot that nobody hears.
// The server and browsers both read this. How a ball flies, bounces and drifts is in engine/ball.ts, which goes by
// these numbers.
import type { GunSpec } from '../fight/numbers.ts';
import { ticks } from '../../../engine/numbers.ts';
import { roll } from '../../../engine/splat.ts';

export const BLUNDERBUSS = 8;
export const BOUNCER = 9;
export const BUBBLES = 10;
export const SLINGSHOT = 11;
/** What a sprinkler flings, which nobody carries. */
export const DROPS = 12;
export type OddGun = typeof BLUNDERBUSS | typeof BOUNCER | typeof BUBBLES | typeof SLINGSHOT;
export type Odd = OddGun | typeof DROPS;
/** The breeze the island's grass leans in, and what bubbles and smoke go by, in metres a second. */
export const BREEZE = [0.55, 0, 0.22] as const;

type Leaves = NonNullable<GunSpec['leaves']>;
/** One dab, as each of a fan of them is only a little of it. */
const speckle: Leaves = seed => [[0, 0, 0.1 + 0.16 * roll(seed, 1)]];
/** A dab with four more flung out past its corners, like a jack. */
const jack: Leaves = seed => {
  const d = 0.27 + 0.06 * roll(seed, 1);
  return [
    [0, 0, 0.24],
    [d, d, 0.1],
    [-d, d, 0.1],
    [d, -d, 0.1],
    [-d, -d, 0.1],
  ];
};
/** Drops in a ring round nothing, as a bubble leaves. */
const ring: Leaves = seed => {
  const d = 0.36 + 0.06 * roll(seed, 1);
  const q = d * 0.7;
  return [
    [d, 0, 0.1],
    [q, q, 0.1],
    [0, d, 0.1],
    [-q, q, 0.1],
    [-d, 0, 0.1],
    [-q, -q, 0.1],
    [0, -d, 0.1],
    [q, -q, 0.1],
  ];
};

export const ODD_SPECS: Record<Odd, GunSpec> = {
  [BLUNDERBUSS]: {
    sway: 1,
    name: 'Blunderbuss',
    lift: 3,
    hopper: 2,
    fire: ticks(0.55),
    reload: ticks(2.3),
    speed: 46,
    gravity: 9,
    life: ticks(0.36),
    zoom: 1.2,
    tight: 1,
    shake: 0.03,
    rise: 0.085,
    settle: 0.9,
    recover: 5,
    fan: { n: 11, wide: 0.15 },
    best: 6,
    leaves: speckle,
  },
  [BOUNCER]: {
    sway: 1,
    name: 'Bouncer',
    lift: 1.2,
    hopper: 10,
    fire: ticks(0.28),
    reload: ticks(1.9),
    speed: 34,
    gravity: 9,
    life: ticks(4),
    zoom: 1.5,
    tight: 0.6,
    shake: 0.006,
    rise: 0.016,
    settle: 0.7,
    recover: 8,
    hops: { n: 4, keep: 0.86 },
    size: 0.11,
    best: 13,
    leaves: jack,
  },
  [BUBBLES]: {
    sway: 1,
    name: 'Bubble Blower',
    lift: 0.6,
    hopper: 14,
    fire: ticks(0.24),
    reload: ticks(2.2),
    speed: 15,
    gravity: 0,
    life: ticks(9),
    zoom: 1.2,
    tight: 3,
    shake: 0.001,
    rise: 0.004,
    settle: 0.6,
    recover: 8,
    drift: { by: 0.03, to: [BREEZE[0], -0.05, BREEZE[2]] },
    size: 0.34,
    best: 6,
    leaves: ring,
  },
  [SLINGSHOT]: {
    sway: 1,
    name: 'Slingshot',
    lift: 1.5,
    hopper: 5,
    fire: ticks(0.8),
    reload: ticks(2),
    speed: 24,
    gravity: 15,
    life: ticks(5),
    zoom: 1.4,
    tight: 0.5,
    shake: 0.004,
    rise: 0.012,
    settle: 0.8,
    recover: 7,
    size: 0.14,
    blast: { reach: 2.4, marks: 16 },
    quiet: true,
    best: 16,
  },
  [DROPS]: {
    sway: 1,
    name: 'Sprinkler',
    lift: 0,
    hopper: 1,
    fire: 1,
    reload: 1,
    speed: 12.5,
    gravity: 12,
    life: ticks(3),
    zoom: 1,
    tight: 1,
    shake: 0,
    rise: 0,
    settle: 0,
    recover: 0,
    size: 0.09,
    quiet: true,
    best: 5,
    leaves: speckle,
  },
};

/**
 * How much better than any other gun an odd one is for someone `d` metres off, or worse below 0, for robots to choose
 * by. `null` is nobody to fight for now.
 */
export function suits(gun: number, d: number | null): number {
  if (gun === BLUNDERBUSS) return d === null ? -0.6 : d < 10 ? 3 : -3;
  if (gun === BUBBLES) return d === null ? -1 : d < 8 ? 1.5 : -3;
  if (gun === BOUNCER) return d === null ? 0 : d < 22 ? 1 : -1.5;
  if (gun === SLINGSHOT) return d === null ? 0 : d > 9 && d < 27 ? 1 : -1.5;
  return 0;
}
