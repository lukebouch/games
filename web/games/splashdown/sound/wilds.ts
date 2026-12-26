// What there is to hear outdoors, and when: how much of each of nature's loops there is where somebody stands, and
// which bird, beast or bell is due next. Pure, going by numbers that ambience.ts works out, so tests can stand anywhere
// at any hour.
import { clamp } from '../../../kit/math.ts';
import type { Day } from './day.ts';
import type { Kind } from './habitat.ts';
import type { Call, Loop } from './nature.ts';
import type { District } from './regions.ts';

/** Where the ears are, as far as what is heard there goes. Distances are in metres, everything else from 0 to 1. */
export type Around = Record<Kind, number> & {
  sea: number;
  still: number;
  running: number;
  falls: number;
  geyser: number;
  fire: number;
  mill: number;
  fair: number;
  /** How far over the ground they are, in metres. */ up: number;
  under: number;
  cave: boolean;
  /** How much of a place somewhere is: 1 in the middle of that sort of district. */ in(d: District): number;
  /** The lighthouse, or wherever else ships are warned off. */ cape: number;
  parrots: number;
  /** Shots about them. Whatever has ears goes quiet. */ fight: number;
  day: Day;
};
const near = (d: number, within: number) => clamp(1 - d / within, 0, 1);
/** How dark it is, 0 to 1. */
export const dark = ({ hour }: Day) => (hour === 'night' ? 1 : hour === 'dusk' ? 0.7 : 0);
const light = ({ hour }: Day) => (hour === 'night' ? 0 : hour === 'dusk' ? 0.3 : 1);
const wet = ({ rain, storm }: Day) => Math.max(rain, storm);
const cold = ({ season, snow }: Day) => (season === 'winter' || snow > 0.2 ? 1 : 0);

/** How loud each loop is, by where they are. Every one is under what a player has to listen for. */
export const LOOPING: Record<Loop, (a: Around) => number> = {
  surf: a => 0.2 * near(a.sea, 75) ** 1.7,
  lapping: a => 0.09 * near(Math.min(a.still, a.sea + 4), 22) ** 1.5 * (a.sea < 30 ? 0.6 : 1),
  brook: a => 0.12 * near(a.running, 26) ** 1.5,
  // It is a long way off that it is first heard, and by its foot there is little else.
  falls: a => 0.4 * near(a.falls, 85) ** 2.2,
  geyser: a => 0.26 * near(a.geyser, 62) ** 1.8,
  crowd: a => 0.17 * near(a.fair, 95) ** 1.3 * (1 - 0.7 * wet(a.day)),
  chorus: a =>
    0.04 *
    clamp(a.woods + 0.6 * a.open + 0.6 * a.in('lake') + 0.5 * a.in('temple') + 0.3 * a.in('swamp'), 0, 1) *
    lively(a) *
    (a.day.hour === 'dawn' ? 1.5 : 1),
  crickets: a =>
    0.045 *
    clamp(a.open + 0.6 * a.woods + a.marsh + 0.6 * a.in('swamp'), 0, 1) *
    Math.max(dark(a.day), a.day.hour === 'golden' ? 0.35 : 0) *
    (1 - wet(a.day)) *
    (1 - cold(a.day)),
  cicadas: a =>
    0.035 *
    clamp(a.dry + 0.35 * a.open + 0.3 * a.in('swamp'), 0, 1) *
    (a.day.hour === 'day' || a.day.hour === 'golden' ? 1 : 0) *
    (a.day.season === 'summer' ? 1 : 0) *
    (1 - wet(a.day)),
  drips: a => (a.cave ? 0.24 : 0),
  below: a => 0.34 * a.under,
  fire: a => 0.12 * near(a.fire, 14) ** 1.4,
  mill: a => 0.14 * near(a.mill, 32) ** 1.4,
};
/**
 * How much of what is outdoors reaches them: little of it in a cave, next to none under water, and less the higher they
 * are over it.
 */
export const outdoors = (a: Around) => (a.cave ? 0.22 : 1) * (1 - 0.94 * a.under) * clamp(1 - (a.up - 14) / 55, 0, 1);
/** These are heard where the ears are, not out of doors. */
export const INSIDE: ReadonlySet<Loop> = new Set(['drips', 'below']);

/**
 * What is heard now and then. `synth` ones are drawn by the engine's own sounds, or ambience.ts's, so that they are in
 * tune with the music.
 */
export type Synth = 'eagle' | 'owl' | 'coyote' | 'creak' | 'bell' | 'foghorn' | 'calliope';
type Habit = {
  /** Seconds from one to the next at its liveliest. */ every: readonly [number, number];
  /** How much of it there is here and now, 0 to 1: the less, the longer between them. */ when: (a: Around) => number;
  /** How far off and how far up it is, in metres. One without a distance is heard from far away, to one side. */ off?: readonly [
    number,
    number,
  ];
  up?: readonly [number, number];
  loud: number;
};
const lively = (a: Around) => light(a.day) * (1 - 0.85 * wet(a.day)) * (1 - 0.6 * cold(a.day)) * (1 - a.fight);
export const HABITS: Record<Exclude<Call, 'whee'> | Synth, Habit> = {
  bird: {
    every: [2.5, 7],
    when: a =>
      clamp(a.woods + 0.55 * a.open + 0.35 * a.in('lake'), 0, 1) * lively(a) * (a.day.hour === 'dawn' ? 1 : 0.75),
    off: [9, 26],
    up: [3, 9],
    loud: 0.3,
  },
  woodpecker: { every: [22, 55], when: a => a.woods * lively(a), off: [14, 30], up: [4, 10], loud: 0.34 },
  loon: {
    every: [30, 70],
    when: a =>
      a.in('lake') *
      near(a.still, 60) *
      (light(a.day) < 1 || a.day.hour === 'dawn' ? 1 : 0.4) *
      (1 - wet(a.day)) *
      (1 - a.fight),
    loud: 0.13,
  },
  gull: {
    every: [8, 22],
    when: a => near(a.sea, 80) * lively(a) * (1 - 0.7 * a.woods),
    off: [14, 32],
    up: [8, 16],
    loud: 0.32,
  },
  raven: {
    every: [28, 65],
    when: a => clamp(a.rock * 1.4 + a.dry, 0, 1) * lively(a),
    off: [16, 30],
    up: [6, 14],
    loud: 0.4,
  },
  rooster: {
    every: [45, 100],
    when: a => a.in('farm') * (a.day.hour === 'dawn' ? 1 : 0.3 * light(a.day)) * (1 - a.fight),
    off: [20, 32],
    up: [0, 2],
    loud: 0.4,
  },
  cow: {
    every: [22, 60],
    when: a => a.in('farm') * a.open * light(a.day) * (1 - a.fight),
    off: [14, 30],
    up: [0, 1],
    loud: 0.34,
  },
  frog: {
    every: [2.5, 8],
    when: a =>
      clamp(a.marsh * 2 + a.in('swamp') + 0.5 * a.in('lake') * near(a.still, 18), 0, 1) *
      (0.3 + 0.7 * Math.max(dark(a.day), wet(a.day))) *
      (1 - cold(a.day)) *
      (1 - a.fight),
    off: [6, 18],
    up: [0, 0.4],
    loud: 0.2,
  },
  bamboo: { every: [13, 26], when: a => a.in('temple') ** 2, off: [8, 20], up: [0, 1], loud: 0.36 },
  whoop: {
    every: [15, 38],
    when: a => a.in('temple') * light(a.day) * (1 - 0.6 * wet(a.day)) * (1 - a.fight),
    off: [18, 32],
    up: [6, 14],
    loud: 0.36,
  },
  parrot: {
    every: [16, 40],
    when: a => Math.max(0.6 * a.in('temple'), near(a.parrots, 45)) * lively(a),
    off: [10, 24],
    up: [4, 9],
    loud: 0.24,
  },
  stones: {
    every: [28, 80],
    when: a => clamp(a.rock * 1.6 + 0.5 * a.dry, 0, 1),
    off: [14, 28],
    up: [2, 10],
    loud: 0.34,
  },
  eagle: { every: [35, 80], when: a => Math.max(a.in('peaks'), 0.5 * a.in('canyon')) * lively(a), loud: 0.6 },
  owl: { every: [18, 45], when: a => a.woods * dark(a.day) * (1 - wet(a.day)) * (1 - a.fight), loud: 0.7 },
  coyote: { every: [40, 90], when: a => Math.max(a.dry, a.in('canyon')) * dark(a.day) * (1 - a.fight), loud: 0.8 },
  // Planks on piles, moved by the water under them.
  creak: {
    every: [4, 11],
    when: a => a.in('swamp') * near(Math.min(a.sea, a.still), 12),
    off: [3, 9],
    up: [-1, 1],
    loud: 0.13,
  },
  // On a buoy, out beyond the breakers.
  bell: { every: [9, 17], when: a => a.in('coast') * near(a.sea, 60), loud: 0.07 },
  foghorn: {
    every: [24, 34],
    when: a => near(a.cape, 150) * (a.day.weather === 'fog' || a.day.weather === 'storm' ? 1 : dark(a.day) * 0.7),
    loud: 0.3,
  },
  calliope: { every: [9, 18], when: a => near(a.fair, 60) ** 0.5, loud: 0.3 },
};
export type Habitual = keyof typeof HABITS;
export const HABITUAL = Object.keys(HABITS) as Habitual[];

/** Seconds between any two of them, so that they take turns. */
const TURNS = 0.9;
/** Says what is due. */
export class Wilds {
  /** How much longer each has to wait, in seconds of its liveliest. */
  private wait: number[];
  private hush = 0;
  private chance: () => number;
  constructor(chance: () => number = Math.random) {
    this.chance = chance;
    this.wait = HABITUAL.map(h => HABITS[h].every[0] * chance());
  }
  /** `each` is told of whatever sounds now. Nothing is made here. */
  tick(dt: number, a: Around, each: (h: Habitual) => void) {
    const reach = outdoors(a);
    this.hush -= dt;
    for (let i = 0; i < HABITUAL.length; i++) {
      const { every, when } = HABITS[HABITUAL[i]];
      const much = when(a) * reach;
      if (much < 0.06) continue;
      this.wait[i] -= dt * much;
      if (this.wait[i] > 0 || this.hush > 0) continue;
      this.wait[i] = every[0] + (every[1] - every[0]) * this.chance();
      this.hush = TURNS;
      each(HABITUAL[i]);
    }
  }
}
