// The numbers a fight goes by: who may play, the guns and what is thrown, and how long everything takes. The server and
// browsers both read this. How people move is the engine's (engine/numbers.ts).
import type { Flight } from '../../../engine/ball.ts';
import { ticks } from '../../../engine/numbers.ts';
import { TICK } from '../../../shared/protocol.ts';
import { BLUNDERBUSS, ODD_SPECS, type Odd } from '../arms/guns.ts';
export * from '../../../engine/numbers.ts';

/** How many may play, robots included. */
export const MOST = 24;
/** Robots have ids from -1 down. */
export const ROBOTS = [
  'Chalk',
  'Pudding',
  'Biscuit',
  'Sprinkler',
  'Deck Chair',
  'Lemonade',
  'Picnic',
  'Wheelbarrow',
  'Marmalade',
  'Hammock',
  'Crumpet',
  'Kettle',
  'Thimble',
  'Gravel',
  'Parsnip',
  'Doormat',
  'Trellis',
  'Custard',
  'Bobbin',
  'Wicket',
  'Turnip',
  'Lantern',
  'Pickle',
  'Teapot',
];

/**
 * Team 0 is red and team 1 blue. Without sides everyone is team -1. In an infestation with every man standing, each
 * begins on a side of their own, which goes by their colour (campOf).
 */
export const RED = 0;
export const BLUE = 1;
export const SOLO = -1;
export const TEAM_COLORS = ['#f0503c', '#2f7de0'];
export const TEAM_NAMES = ['Red', 'Blue'];
/** The side that somebody of that colour begins, and the colour of a side begun like that, or null of any other. */
export const campOf = (color: number) => color + 2;
export const campColor = (team: number) => (team >= 2 ? team - 2 : null);

/** Seconds of countdown in the plane, and that the scores stay up. */
export const COUNTDOWN = 3;
export const OVER = 6;
/**
 * Ticks that a body stays in play without its player, as long as the room keeps their seat, as being away too long is
 * out for good.
 */
export const GRACE = ticks(15);
/**
 * How much of that comes back for each tick they are here: all of it in a minute. Well under 1, so that coming and
 * going still uses it up.
 */
export const GRACE_BACK = 0.25;
/** How long someone may stay outside the ring before they are out. Back inside, it starts again. */
export const RING_OUT = ticks(5);

/** Seconds that browsers draw others behind the server's clock, and the least that paint is tested behind it. */
export const BEHIND = 0.1;
/**
 * Seconds that others carry on as they were going once the views run out, rather than stop dead. Drawing them further
 * behind instead would let fewer views run out, but would put what is seen past the server's rewind (players.ts
 * MOST_REWIND), so that good aim misses.
 */
export const GUESS_AHEAD = 0.1;

/**
 * How far to either side a ball may stray, in radians, by whether whoever fires it is still, moving or in the air.
 * Crouching makes no difference. Getting looser is instant, and steadying takes about 0.3 seconds, at STEADY of what is
 * left each tick.
 */
export const LOOSE = { still: 0.0119, move: 0.01764, air: 0.0602 };
export const STEADY = 0.15;
/** Slower than this is standing still, in metres a second. */
export const STILL = 0.5;
/** What zooming in leaves of that, except in the air, and what calm hands do (guns.ts Body). */
export const ZOOM_STEADY = 0.8;
export const CALM_HANDS = 0.55;
/**
 * The balloon launcher is fired from the map: its balloon is lobbed high to come down on a spot chosen there, at most
 * ROCKET_REACH metres off on the level, which is as far as its speed carries it at 45 degrees. It never leaves lower
 * than ROCKET_PITCH, so it can't be fired straight at anyone.
 */
const ROCKET_SPEED = 28;
export const ROCKET_REACH = 60;
export const ROCKET_PITCH = 0.6;
export const RIFLE = 0;
export const SNIPER = 1;
export const PISTOL = 2;
export const MACHINE = 3;
export const RPG = 4;
export type Gun = typeof RIFLE | typeof SNIPER | typeof PISTOL | typeof MACHINE | typeof RPG | Odd;
/** Guns that are each for one thing (arms/guns.ts) are numbered from here, past everything else that can be in hand. */
export const ODD = BLUNDERBUSS;
export const isOdd = (g: Gun | undefined): g is Odd => g !== undefined && g >= ODD;
/** What a gun is like, called after the plain guns they work like: gear.ts NAMES says what everyone calls them. */
export type GunSpec = Flight & {
  name: string;
  /** Balls it holds, ticks between two, and ticks to fill it again. */
  hopper: number;
  fire: number;
  reload: number;
  /** How fast its balls leave, how hard they fall, and the ticks they last. */
  speed: number;
  gravity: number;
  life: number;
  /** How many times nearer it brings things, which steadies the aim a little. */
  zoom: number;
  /** How far its balls stray, as a share, and how much of the extra stray from moving or being in the air it keeps. */
  tight: number;
  sway: number;
  /** How hard firing it jolts the view, and how far each shot lifts the aim, in radians. */
  shake: number;
  rise: number;
  /** How much of that lift the aim falls back by, and how quickly, a second. */
  settle: number;
  recover: number;
  /**
   * Its balls go off where they stop, soaking everyone within `reach` metres that they can see, and fling water `marks`
   * ways.
   */
  blast?: {
    reach: number;
    marks: number;
  };
  /** Nobody hears it but whoever is right beside it, and firing gives nobody away. */
  quiet?: true;
  /** How far off it is best fired from, in metres, for robots, or 0 for as they like. */
  best: number;
  /**
   * What it leaves where a ball lands, in place of a splash: square flecks, each so far across the surface and up it,
   * and so big.
   */
  leaves?(seed: number): readonly (readonly [u: number, v: number, size: number])[];
};
const BALL_SPEED = 58.5;
const BALL_GRAVITY = 6;
const BALL_TICKS = ticks(2);
/**
 * The balloon bursts where it lands, on whoever it meets, or at the end of its flight, and like a grenade does whoever
 * fired it no harm.
 */
export const ROCKET_BLAST = 14;
const ROCKET_MARKS = 150;
export const GUNS: readonly GunSpec[] = [
  {
    name: 'Rifle',
    hopper: 30,
    fire: 10,
    reload: ticks(2),
    speed: BALL_SPEED * 1.25,
    gravity: BALL_GRAVITY,
    life: BALL_TICKS,
    zoom: 2.2,
    tight: 0.525,
    sway: 1,
    shake: 0.006,
    rise: 0.006,
    settle: 0.8,
    recover: 9,
    best: 0,
  },
  {
    name: 'Sniper',
    hopper: 5,
    fire: ticks(1.25),
    reload: ticks(4),
    speed: 165,
    gravity: 2,
    life: ticks(2.5),
    zoom: 5.2,
    tight: 1,
    sway: 1,
    shake: 0.02,
    rise: 0.055,
    settle: 0.9,
    recover: 3.5,
    best: 0,
  },
  {
    name: 'Pistol',
    hopper: 15,
    fire: 9,
    reload: ticks(0.8),
    speed: 48,
    gravity: 8,
    life: ticks(0.75),
    zoom: 1.2,
    tight: 1,
    sway: 0.15,
    shake: 0.003,
    rise: 0.028,
    settle: 0.55,
    recover: 11,
    best: 0,
  },
  {
    name: 'Machine Gun',
    hopper: 85,
    fire: 4,
    reload: ticks(3),
    speed: BALL_SPEED,
    gravity: BALL_GRAVITY,
    life: BALL_TICKS,
    zoom: 1.3,
    tight: 0.85,
    sway: 1,
    shake: 0.004,
    rise: 0.005,
    settle: 0.5,
    recover: 6,
    best: 0,
  },
  {
    name: 'RPG',
    hopper: 1,
    fire: ticks(0.9),
    reload: ticks(3.2),
    speed: ROCKET_SPEED,
    gravity: ROCKET_SPEED ** 2 / ROCKET_REACH,
    life: ticks(6),
    zoom: 1,
    tight: 0.3,
    sway: 1,
    shake: 0.03,
    rise: 0,
    settle: 0,
    recover: 4,
    blast: { reach: ROCKET_BLAST, marks: ROCKET_MARKS },
    best: 0,
  },
];
export const specOf = (g: Gun): GunSpec => (isOdd(g) ? ODD_SPECS[g] : GUNS[g]);
/** How far a gun's balls carry, in metres, before they are gone. */
export const reachOf = (g: Gun) => {
  if (g === RPG) return ROCKET_REACH;
  const { speed, life, best, drift, gravity } = specOf(g);
  if (drift) return best * 1.6;
  const far = speed * life * TICK;
  return isOdd(g) ? Math.min(far, (speed * speed) / gravity) : far;
};

/**
 * What can be in hand besides a gun: a grenade, a sentry, and from THING on one of the other kinds of thing to throw or
 * set down (arms/rules.ts THINGS).
 */
export const GRENADE = 5;
export const SENTRY = 6;
export const THING = 16;
export type ThingItem = typeof THING | 17 | 18 | 19 | 20 | 21 | 22 | 23;
export type Item = Gun | typeof GRENADE | typeof SENTRY | ThingItem;
export const isThing = (i: Item): i is ThingItem => i >= THING;

/** Ticks between two uses. */
export const USE_TICKS = ticks(0.6);
export const TOSS = 17;
export const NADE_GRAVITY = 16;
export const FUSE = ticks(1.6);
export const BLAST = 12;
/** How far a sentry sees, how far it turns to either side (so 40 degrees in all), and how fast. */
export const SENTRY_RANGE = 20;
export const SENTRY_ARC = (20 * Math.PI) / 180;
export const SENTRY_TURN = 2.5;
export const SENTRY_FIRE = ticks(0.4);
export const SENTRY_SPREAD = 0.008;
/**
 * Sentries stay until broken or their owner leaves: hits they take, what a grenade's blast does to one, and at how much
 * left they blink.
 */
export const SENTRY_HP = 30;
export const SENTRY_BLAST = 15;
export const SENTRY_WORN = 8;
/**
 * Sentries one player may have down at once, another taking the place of their oldest, and metres along the ground
 * between those of one side.
 */
export const SENTRY_MOST = 2;
export const SENTRY_GAP = 15;

/** Paint that goes this near someone presses them, as whoever is pressed has other things on their mind. */
export const PRESSED_NEAR = 1.5;
/** How many of the latest splats the feed shows. */
export const FEED_KEPT = 5;
