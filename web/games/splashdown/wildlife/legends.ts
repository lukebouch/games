// The legends, one of which is about in each match: what each is, where it lives, what it does to those who bother it, and what is said of it. How it goes about that is in legend.ts.
import { TICK } from '../../../shared/protocol.ts';
import type { Kind as Find } from '../gear.ts';
import type { Home } from './kinds.ts';
import { DESERT, GRASS, OTHER, ROCK, SAND, SNOW, WOODS, type Needs } from './land.ts';
import type { Paces } from './way.ts';

/** `stamp` sends a ring out over the ground, to be jumped; `hurl` throws something big at where somebody stands; `spout` is a jet of water; `rush` is it, coming straight at them; `bolts` is lightning, wherever it is marked. */
export type Move = 'stamp' | 'hurl' | 'spout' | 'rush' | 'bolts';
/** A box of it that a ball meets, in metres: how long, wide and high, and how far ahead of its middle, to its right, and up its bottom is. */
export type Bulk = readonly [l: number, w: number, h: number, ahead: number, side: number, up: number];
export type Legend = {
  name: string;
  /** What Ranger Radio says of it in the plane, once somebody has upset it, and once it has had enough. */ rumour: string; upset?: string; done: string;
  homes: readonly Home[]; on: readonly number[]; needs: Needs; pace: Paces;
  /** How many times larger than its model it is. */ big: number;
  bulk: readonly Bulk[]; /** Its size over all, as paint on it is placed by. Both are as it stands there. */ size: readonly [l: number, w: number, h: number];
  /** How many splats it takes, and how much one grenade or rocket counts for. */ tough: number; blast: number;
  /** How near is too near, how far off somebody can be and still be got at, and how hard it throws them, in metres a second. */ near: number; reach: number; toss: number;
  moves: readonly Move[]; /** Seconds between one and the next. */ rest: number;
  /** How it goes home: into the ground or the water, off on foot, or off into the sky. */ leaves: 'sinks' | 'runs' | 'flies';
  /** The gold there is for whoever gets to it first, and what else. */ gold: Find; rare: readonly Find[];
  /** It never stands and fights, but keeps out of reach. */ shy?: true;
  /** It goes sideways. */ sideways?: true;
};
const on = (wide: number, tall: number, step = 0.56, wade = 0.6): Needs => ({ wide, tall, step, wade });

const MADE: readonly Legend[] = [
  {
    name: 'Old Mossy', rumour: 'Something big was seen in Mirror Lake this morning. Officially, it was a log.', upset: 'Somebody has upset the log in Mirror Lake.', done: 'Old Mossy has had enough, and sent something shiny our way. It is on your map.',
    homes: [[-104, -30, 34], [-70, -8, 30]], on: [], needs: { wide: 2, tall: 40, step: 1.6, wade: 9, float: 0.9, least: 1 }, pace: { walk: 1.7, trot: 3.6, run: 7 },
    big: 1.35, bulk: [[3.4, 2.4, 1.7, 0, 0, 0], [2.6, 1.7, 1.2, -2.9, 0, 0], [1, 1, 3.7, 2.2, 0, 0.7], [1.7, 1.1, 1, 2.9, 0, 3.9]], size: [8, 2.4, 2.6],
    tough: 44, blast: 7, near: 9, reach: 42, toss: 13, moves: ['spout', 'spout', 'stamp'], rest: 1.7, leaves: 'sinks', gold: 'goldSniper', rare: ['jets', 'rpg', 'hook'],
  },
  {
    name: 'Bigfoot', rumour: 'Somebody very tall was seen in the Giant Grove. We would like our hat back.', upset: 'Somebody has upset Bigfoot. Things are being thrown in the Giant Grove.', done: 'Bigfoot has had enough, and dropped everything. It is on your map. No sign of the hat.',
    homes: [[-214, -14, 26], [-206, 18, 28], [-196, 44, 20]], on: [WOODS, GRASS, OTHER], needs: on(1, 48), pace: { walk: 1.8, trot: 4, run: 7.5 },
    big: 1.3, bulk: [[1.2, 2, 3.6, 0, 0, 0]], size: [1.4, 2.1, 3.6],
    tough: 40, blast: 7, near: 7, reach: 46, toss: 12, moves: ['hurl', 'stamp', 'hurl'], rest: 1.6, leaves: 'runs', gold: 'goldRifle', rare: ['boots', 'smock', 'hook'],
  },
  {
    name: 'The Yeti', rumour: 'Somebody is rolling very big snowballs up on Thunder Peaks. Mind your heads.', upset: 'Somebody has upset the Yeti. Thunder Peaks would like an apology.', done: 'The Yeti has rolled off home without its things. They are on your map.',
    homes: [[-186, -133, 16]], on: [SNOW, GRASS, ROCK], needs: on(1, 50), pace: { walk: 1.6, trot: 3.6, run: 9, charge: 12 },
    big: 1.3, bulk: [[1.5, 2.4, 3.7, 0, 0, 0]], size: [1.7, 2.5, 3.7],
    tough: 40, blast: 7, near: 7, reach: 60, toss: 13, moves: ['hurl', 'hurl', 'rush'], rest: 1.5, leaves: 'runs', gold: 'goldMachine', rare: ['wings', 'boots', 'rpg'],
  },
  {
    name: 'The Hermit', rumour: 'A beach hut has got up and walked off. If you see it, do not knock.', upset: 'Somebody knocked on the beach hut.', done: 'The Hermit has moved out of its hut. What it kept in there is on your map.',
    homes: [[150, -98, 24], [206, 216, 30], [214, 142, 28], [-284, 166, 22], [152, 144, 26]], on: [SAND], needs: on(3, 76, 0.56, 0.4), pace: { walk: 1.3, trot: 4, run: 6, charge: 10 },
    big: 1.2, bulk: [[4.4, 5, 2.2, 0, 0, 0.2], [3.8, 4.2, 4.6, 0, 0, 2.2]], size: [5.2, 5.6, 6.4],
    tough: 48, blast: 8, near: 8, reach: 40, toss: 13, moves: ['rush', 'rush', 'stamp'], rest: 1.5, leaves: 'sinks', gold: 'goldRifle', rare: ['sentry', 'smock', 'radar'], sideways: true,
  },
  {
    name: 'The Thunderbird', rumour: 'There is thunder over the peaks, and it has feathers. Do look up.', upset: 'Somebody has upset the Thunderbird. Do not stand next to anything tall.', done: 'The Thunderbird has left without most of its feathers. What it dropped is on your map.',
    homes: [[-173, -158, 26], [-222, -150, 26]], on: [], needs: on(0, 8, 9), pace: { walk: 1, trot: 1, run: 1 },
    big: 1.6, bulk: [[4.2, 1.5, 1.5, 0, 0, -0.8], [2.4, 11, 0.7, 0.2, 0, -0.2]], size: [4.4, 11, 1.5],
    tough: 26, blast: 6, near: 0, reach: 80, toss: 12, moves: ['bolts'], rest: 1.6, leaves: 'flies', gold: 'goldSniper', rare: ['wings', 'jets', 'radar'],
  },
  {
    name: 'The Golden Jackalope', rumour: 'Something gold went by near Dry Gulch, too fast for the camera.', done: 'Somebody caught the Golden Jackalope! It has paid up, and that is on your map.',
    homes: [[34, 84, 22], [14, 190, 18], [62, 126, 20]], on: [DESERT, GRASS, SAND], needs: on(0, 12, 1.1, 0.2), pace: { walk: 2.4, trot: 8, run: 15.5 },
    big: 1, bulk: [[1, 0.6, 1.1, 0, 0, 0]], size: [1, 0.6, 0.9],
    tough: 4, blast: 1, near: 0, reach: 30, toss: 10, moves: [], rest: 0, leaves: 'sinks', gold: 'goldMachine', rare: ['boots', 'wings', 'key'], shy: true,
  },
];
/** With what a ball meets as large as what is seen. */
export const LEGENDS: readonly Legend[] = MADE.map(k => ({ ...k, bulk: k.bulk.map(b => b.map(n => n * k.big) as unknown as Bulk), size: k.size.map(n => n * k.big) as unknown as Legend['size'] }));

const ticks = (s: number) => Math.round(s / TICK);
/** Seconds from the start of each to when it happens: long enough to see it coming and be somewhere else. */
export const WIND = { stamp: 1.15, spout: 1.3, rush: 1.25, hurl: 0.95, bolts: 1.7 } as const;
/** How fast a ring goes out over the ground and how far, in metres, and how thick it is. */
export const RING = 11, RINGS = 17, THICK = 0.8;
/** How fast the front of a jet goes, for how many seconds it blows, and how wide it is to either side. */
export const JET = 34, BLOWS = 1.25, BESIDE = 1.35;
/** How long something thrown is in the air, in ticks, and how near to where it lands is too near, for that and for lightning, in metres. */
export const THROWN = ticks(1.2), SPLAT = 3.6, STRUCK = 2.8;
/** How long it takes giving up, when in that it lets go of what it has, how long that is in the air, in ticks, and how long it then takes to be gone. */
export const YIELDS = ticks(5.2), LETS = ticks(2.1), PRIZE = ticks(1.6), GOES = ticks(3);
