// One small animal that goes along with somebody, as the server and every browser know it, and that somebody as it knows
// them. How it gets about is in go.ts.
import type { World } from '../../../engine/world.ts';
import type { Tide } from '../sea/surface.ts';
import { SIT, type Doing, type Kind } from './kinds.ts';
import { AWAY, type Act } from './told.ts';

export type Spot = { x: number; y: number; z: number };

// ---- Its person
/**
 * Its person, as whoever runs this knows them. `on` is whether there is something under their feet or they swim at the
 * top, and `afoot` whether nothing carries them.
 */
export type Lead = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** How fast they go over the ground, and the way they do. */
  speed: number;
  head: number;
  yaw: number;
  on: boolean;
  afoot: boolean;
  crouch: boolean;
};
export const newLead = (): Lead => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vz: 0,
  speed: 0,
  head: 0,
  yaw: 0,
  on: false,
  afoot: false,
  crouch: false,
});

// ---- The animal
/** Where it is: on its own feet, on a shoulder, or in something of the fleet's or a car of the train. */
export const GROUND = 0;
export const SHOULDER = 1;
export const ABOARD = 2;
/**
 * What it is at besides what kinds.ts says: going somewhere, holding still at something it has noticed, being glad,
 * missing somebody, rooting for something, and shaking itself.
 */
export const GOING = -1;
export const POINTS = -2;
export const GLADLY = -3;
export const MOPES = -4;
export const ROOTS = -5;
export const SHAKES = -6;

/** A jump from a place to another, `long` seconds of it and `up` high, and where it is (GROUND and so on) after that. */
export type Leap = Spot & { t: number; long: number; up: number; tx: number; ty: number; tz: number; to: number };
/** How many of its person's tracks are kept. */
export const TRACKS = 128;

export type Pal = {
  kind: Kind;
  n: number;
  /** Its chest, on the ground, and its hips. */
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  /** The way its chest faces, how fast it goes, and how much water it stands in. */
  yaw: number;
  speed: number;
  wet: number;
  swims: boolean;
  place: number;
  leap: Leap | null;
  doing: Doing;
  /** Seconds it has been at that, once there. */
  since: number;
  /** Seconds its person has stood still. */
  still: number;
  /** Which of the whiles it thinks of something to do in this is, or -1, and which other it greets, or -1. */
  epoch: number;
  mate: number;
  /** Where it is off to, and whether it has that in sight. */
  goalX: number;
  goalZ: number;
  direct: boolean;
  /** Whether it turns to face something once there, and what. */
  faces: boolean;
  faceX: number;
  faceZ: number;
  turning: boolean;
  /** Seconds until it thinks again of where it is going. */
  think: number;
  /** Its person's tracks, round and round, how many there have been, and which it is at. */
  track: Float32Array;
  made: number;
  at: number;
  /** Seconds it has not got past something, and whether it has lost them. */
  stuck: number;
  lost: boolean;
  /** How wet it is, 0 to 1, how long until it is done shaking, or 0, and when it was last soaked. */
  damp: number;
  shaking: number;
  soaked: number;
  act: Act;
  /** Which corner of a WAY it is off to. */
  leg: number;
  /** It is somewhere, rather than nowhere at all. */
  here: boolean;
};
export const newPal = (kind: Kind, n: number): Pal => ({
  kind,
  n,
  x: 0,
  y: 0,
  z: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  yaw: 0,
  speed: 0,
  wet: 0,
  swims: false,
  place: GROUND,
  leap: null,
  doing: SIT,
  since: 0,
  still: 0,
  epoch: -1,
  mate: -1,
  goalX: 0,
  goalZ: 0,
  direct: true,
  faces: false,
  faceX: 0,
  faceZ: 0,
  turning: false,
  think: 0,
  track: new Float32Array(TRACKS * 3),
  made: 0,
  at: 0,
  stuck: 0,
  lost: false,
  damp: 0,
  shaking: 0,
  soaked: 0,
  act: [AWAY, 0],
  leg: 0,
  here: false,
});

/** The way it lies, from its hips to its chest. */
export const lies = (p: Pal) => Math.atan2(p.hx - p.x, p.hz - p.z);
/** Lays it out straight from its chest, level, the way that faces. */
export function straighten(p: Pal, x: number, y: number, z: number, yaw: number) {
  p.x = x;
  p.y = p.hy = y;
  p.z = z;
  p.yaw = yaw;
  p.hx = x + Math.sin(yaw) * p.kind.long;
  p.hz = z + Math.cos(yaw) * p.kind.long;
}
/** Puts it down somewhere, facing some way. */
export function put(p: Pal, x: number, y: number, z: number, yaw: number) {
  straighten(p, x, y, z, yaw);
  p.speed = 0;
  p.leap = null;
  p.place = GROUND;
  p.here = true;
  p.stuck = 0;
  p.lost = false;
  p.made = p.at = 0;
  p.think = 0;
  p.epoch = -1;
  aims(p, x, z);
  p.direct = true;
}
/** That is where it is off to. */
export function aims(p: Pal, x: number, z: number) {
  p.goalX = x;
  p.goalZ = z;
}
/** That is what it turns to, once it is there. */
export function faces(p: Pal, x: number, z: number) {
  p.faceX = x;
  p.faceZ = z;
  p.faces = true;
}

// ---- The moment it goes about in
/** What one goes by just now. Whoever runs them fills in the same one for each, over and over. */
export type Moment = {
  world: World;
  tide?: Tide;
  /** The match's tick, for wherever the train is, and seconds since the last time. */
  tick: number;
  dt: number;
  others: readonly Pal[];
  /** What it is about (told.ts), and the tick it was last soaked at, or 0. */
  act: Act;
  soaked: number;
  lead: Lead | null;
  /** Where its place is in whatever it rides in, whoever it has had enough of, and a fire that is lit by its person. */
  seat: (Spot & { yaw: number }) | null;
  foe: Spot | null;
  fire: Spot | null;
};
export const newMoment = (world: World, others: readonly Pal[]): Moment => ({
  world,
  tick: 0,
  dt: 0,
  others,
  act: [AWAY, 0],
  soaked: 0,
  lead: null,
  seat: null,
  foe: null,
  fire: null,
});
