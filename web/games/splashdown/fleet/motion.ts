// How anything big that gets about moves, a tick at a time, whether it is driven (moves.ts) or ridden (steeds/move.ts):
// turning where there is room to, sliding along walls, coming out of tight spots, and being carried off by water.
// The server and browsers both run it, so it goes only by what it is given.
import { angle, clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Surface } from '../sea/surface.ts';

export type Mover = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  turn: number;
  /** Ticks it has pushed at something and got nowhere. */
  jam: number;
};
/** Whether something has room at a place, turned that way. */
export type Fits = (x: number, y: number, z: number, yaw: number) => boolean;

export const GRAVITY = 20;
/** The furthest anything goes at once, in metres, so that nothing is ever skipped over. */
export const BIT = 0.24;
/** Something closer to what it met than this has not really met it. */
export const TOUCHES = 0.005;

/** The share of the way that something goes in a tick toward what it is eased to. */
export const ease = (rate: number) => 1 - Math.exp(-rate * TICK);

/** How many ways there are to try as something turns, and for each what it turns about and how far it edges aside. */
export const PIVOTS = 7;
const ABOUT = [0, -1, 1, 0, 0, 0, 0];
const ASIDE_X = [0, 0, 0, 0.05, -0.05, 0, 0];
const ASIDE_Z = [0, 0, 0, 0, 0, 0.05, -0.05];
export const pivot = { x: 0, z: 0 };
/**
 * Puts into `pivot` where the middle of something comes to be as it turns to `yaw` the `way`th way: about its middle,
 * or by a wall about its back, `reach` metres off, then its front, then with a step aside.
 */
export function pivotTo(q: Mover, yaw: number, reach: number, way: number) {
  const along = reach * ABOUT[way];
  pivot.x = q.x + (Math.sin(yaw) - Math.sin(q.yaw)) * along + ASIDE_X[way];
  pivot.z = q.z + (Math.cos(yaw) - Math.cos(q.yaw)) * along + ASIDE_Z[way];
}

type Step = { x: number; z: number };
type Room = (x: number, z: number) => boolean;
/** `bounce` is how much of its speed into a wall it keeps, coming back off it. */
const rebound = (v: number, bounce: number) => (bounce ? v * -bounce : 0);
function slideX(q: Mover, step: Step, ok: Room, bounce: number): boolean {
  if (!ok(q.x + step.x, q.z)) return false;
  q.x += step.x;
  q.vz = rebound(q.vz, bounce);
  step.z = 0;
  return true;
}
function slideZ(q: Mover, step: Step, ok: Room, bounce: number): boolean {
  if (!ok(q.x, q.z + step.z)) return false;
  q.z += step.z;
  q.vx = rebound(q.vx, bounce);
  step.x = 0;
  return true;
}
/** Up against something, it goes along one axis alone, the one it goes faster along first. False if it can do neither. */
export const slideAlong = (q: Mover, step: Step, ok: Room, bounce: number): boolean =>
  Math.abs(step.x) >= Math.abs(step.z)
    ? slideX(q, step, ok, bounce) || slideZ(q, step, ok, bounce)
    : slideZ(q, step, ok, bounce) || slideX(q, step, ok, bounce);

/** How far out and how high up something stuck looks for room, in metres, and whether it may be turned to fit. */
export type Search = { out: number; top: number; turned: boolean };
function putAt(q: Mover, x: number, y: number, z: number) {
  q.x = x;
  q.y = y;
  q.z = z;
  q.vx = q.vy = q.vz = 0;
}
/**
 * Something that hasn't room where it is, after a fall or a push, comes out to the nearest place it has: up, then round
 * about, then far up.
 */
export function comeOut(q: Mover, fits: Fits, { out, top, turned }: Search) {
  for (let up = 0.1; up <= 1.5; up += 0.1) {
    if (fits(q.x, q.y + up, q.z, q.yaw)) {
      q.y += up;
      q.vy = Math.max(0, q.vy);
      return;
    }
  }
  for (let r = 0.25; r <= out; r += 0.25) {
    for (let i = 0; i < 12; i++) {
      for (let up = 0; up <= 2; up += 0.5) {
        const x = q.x + Math.sin((i * Math.PI) / 6) * r;
        const z = q.z + Math.cos((i * Math.PI) / 6) * r;
        if (fits(x, q.y + up, z, q.yaw)) {
          if (turned) q.yaw = angle(q.yaw);
          putAt(q, x, q.y + up, z);
          return;
        }
        if (turned && fits(x, q.y + up, z, q.yaw + Math.PI / 2)) {
          q.yaw = angle(q.yaw + Math.PI / 2);
          putAt(q, x, q.y + up, z);
          return;
        }
      }
    }
  }
  for (let y = Math.ceil(q.y); y < top; y++) {
    if (fits(q.x, y, q.z, q.yaw)) {
      putAt(q, q.x, y, q.z);
      return;
    }
  }
}

/** Water that runs takes along whatever stands in it `deep` metres. */
export function carry(q: Mover, sea: Surface, deep: number) {
  if (deep <= 0.45) return;
  const run = Math.hypot(sea.vx, sea.vz);
  if (run <= 0.3) return;
  const e = ease(2.6 * clamp((deep - 0.3) / 0.5, 0, 1));
  q.vx += (sea.vx - q.vx) * e;
  q.vz += (sea.vz - q.vz) * e;
}
/** Holds it to a speed over the ground, and gives how fast it went before that. */
export function limit(q: Mover, most: number): number {
  const fast = Math.hypot(q.vx, q.vz);
  if (fast > most) {
    q.vx *= most / fast;
    q.vz *= most / fast;
  }
  return fast;
}
/** Takes it up or down by its speed, a bit at a time, as far as there is room. */
export function sink(q: Mover, fits: Fits) {
  let left = q.vy * TICK;
  for (let n = 0; Math.abs(left) > 1e-7 && n < 8; n++) {
    const by = clamp(left, -0.2, 0.2);
    if (fits(q.x, q.y + by, q.z, q.yaw)) {
      q.y += by;
      left -= by;
    } else if (Math.abs(left) > 0.02) {
      left *= 0.5;
    } else {
      q.vy = 0;
      break;
    }
  }
}

/** The most that `jam` counts up to. */
export const JAMMED = 130;
/** Counts how long it has pushed at something and got nowhere. */
export function strain(q: Mover, stuck: boolean) {
  q.jam = stuck ? Math.min(JAMMED, q.jam + 1) : Math.max(0, q.jam - 2);
}
/** How hard it scrambles for that, from 0 to 1: up over what it otherwise couldn't climb, so that no hole holds it. */
export const scramble = (q: Mover) => clamp((q.jam - 50) / 60, 0, 1);
