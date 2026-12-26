// How steeds go, a tick at a time: over the ground, through water and, for the dolphin, out of it. The server runs it
// for every one of them, and whoever is on one runs it for theirs in their own browser.
// They go the way whoever rides them means to, as on foot: the stick is by where they look, and the steed comes round
// to it as fast as it can turn. So they can look, and shoot, anywhere while it runs.
import * as K from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import type { Near } from '../fleet/solid.ts';
import type { Tide } from '../sea/surface.ts';
import { fins } from './fins.ts';
import type { Herd } from './ground.ts';
import type { Name } from './kinds.ts';
import { legs } from './legs.ts';

/**
 * One of them, `id` being its place from 0, and all there is to know of how it moves. Replaced every tick, never
 * changed.
 */
export type Steed = {
  id: number;
  kind: Name;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** `pitch` lifts its nose, and `turn` is how fast it turns to its left, in radians a second. */
  yaw: number;
  pitch: number;
  turn: number;
  /** How far it is over what would hold it up, in metres. */
  up: number;
  /**
   * Ticks it has pushed at something and got nowhere, after which it scrambles up over what it otherwise couldn't, so
   * that no hole holds it.
   */
  jam: number;
  /**
   * Where it was when it last got anywhere, how many ticks it has been up against things about there since, and which
   * ways it tried, an eighth of a turn to a bit.
   */
  px: number;
  pz: number;
  held: number;
  ways: number;
  /** Ticks of fright it has left, and which way it means to go meanwhile. */
  wild: number;
  flee: number;
  /** ALOFT, AFLOAT and the rest, added up. */
  on: number;
};
/**
 * Off the ground, swimming, sitting or drawn into its shell, refusing to go on, frightened, head down in the grass,
 * asleep, under water; and Jump was down last tick, and it steps back to have room to turn.
 */
export const ALOFT = 1;
export const AFLOAT = 2;
export const TUCKED = 4;
export const BALKS = 8;
export const WILD = 16;
export const GRAZES = 32;
export const SLEEPS = 64;
export const UNDER = 128;
export const HELD = 256;
export const BACKS = 512;

export const standing = (id: number, kind: Name, x: number, y: number, z: number, yaw: number): Steed => ({
  id,
  kind,
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw,
  pitch: 0,
  turn: 0,
  up: 0,
  jam: 0,
  px: x,
  pz: z,
  held: 0,
  ways: 0,
  wild: 0,
  flee: 0,
  on: 0,
});

/**
 * What it does this tick for whoever rides it, or, with `manned` false, for whatever it has in mind itself. `herd` and
 * `craft` are what is about it.
 */
export function moveOn(
  w: World,
  at: Steed,
  k: K.Control,
  tide?: Tide,
  herd?: Herd,
  craft?: Near,
  manned = true,
): Steed {
  const q = { ...at };
  q.on = (k.b & K.JUMP ? HELD : 0) | (q.on & (GRAZES | SLEEPS)) | (q.wild > 0 ? WILD : 0);
  if (q.wild > 0) q.wild--;
  const going = { w, q, from: at, k, tide, herd, craft, manned, to: q.yaw, go: 0, sharp: 1, bumped: false };
  if (q.kind === 'dolphin') fins(going);
  else legs(going);
  return q;
}
