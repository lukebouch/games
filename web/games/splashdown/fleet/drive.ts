// How boats, cars and the rest move, a tick at a time. The server runs it for whoever drives, and so does their own
// browser.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import type { Tide } from '../sea/surface.ts';
import { SPEC, isBoat, type Spec } from './craft.ts';
import { EACH_NEAR, meet, seatAt, type Near } from './solid.ts';
import { afloat } from './afloat.ts';
import { dive } from './dive.ts';
import { wheel } from './wheels.ts';
import { sway } from '../tempest/sway.ts';

/** Everything there is to drive, in the order the view numbers them. */
export const CRAFT = ['buggy', 'cart', 'jetski', 'speedboat', 'sub', 'pedalo'] as const;
export type Craft = (typeof CRAFT)[number];
/**
 * How big and heavy whatever people and craft bump into is: everything there is to drive, by its place in CRAFT, and
 * then the basket of a hot-air balloon (balloons/).
 */
export const BULK: readonly Pick<Spec, 'wide' | 'long' | 'low' | 'high' | 'mass'>[] = [
  ...CRAFT.map(k => SPEC[k]),
  { wide: 1.15, long: 1.15, low: 0, high: 1.3, mass: 2 },
];
/** Where that basket is among them. */
export const BASKET_AT = CRAFT.length;
/**
 * One of the fleet, `id` being its place in it from 0, and all there is to know of how it moves. Replaced every tick,
 * never changed.
 */
export type Drive = {
  id: number;
  kind: Craft;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** `pitch` lifts its nose and `roll` leans it to its right. */ yaw: number;
  pitch: number;
  roll: number;
  /** How fast it turns to its left, in radians a second. */ turn: number;
  /** Where the wheel is, -1 full left to 1 full right, and how hard the motor works, -1 to 1. */ steer: number;
  gas: number;
  /** How far it is over what would hold it up, in metres: 0 on the ground or afloat, more in a jump. */ up: number;
  /** What is left of its boost, 0 to 1. */ fuel: number;
  /** Ticks it has pushed at something and got nowhere, after which it scrambles up over what it otherwise couldn't, so that no hole holds it. */ jam: number;
  /** HORN, BOOST and the rest, added up. */ on: number;
};
/**
 * What others see and hear of it: its horn, its boost, its tyres sliding, the wheels or hull off the ground, and a hull
 * that is on the ground.
 */
export const HORN = 1;
export const BOOST = 2;
export const SKID = 4;
export const ALOFT = 8;
export const AGROUND = 16;
/** The one they ride in, and which of its seats they are in, from 1. */
export type Seat = { id: number; n: number };

export const parked = (id: number, kind: Craft, x: number, y: number, z: number, yaw: number): Drive => ({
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
  roll: 0,
  turn: 0,
  steer: 0,
  gas: 0,
  up: 0,
  fuel: 1,
  jam: 0,
  on: 0,
});

/** What a craft does this tick for whoever is at the wheel, or for nobody. `near` is the other craft about it. */
export function moveOn(w: World, at: Drive, k: K.Control, tide?: Tide, near?: Near, manned = true): Drive {
  const q = { ...at };
  q.on = manned && k.b & K.GADGET ? HORN : 0;
  const going = { w, q, from: at, k, tide, near, manned };
  if (q.kind === 'sub') dive(going);
  else if (isBoat(q.kind)) afloat(going);
  else wheel(going);
  return q;
}
/** One tick for a craft with nobody at the wheel: it rolls or drifts to a stop, or goes where the water takes it. */
export const coast = (w: World, at: Drive, tide?: Tide, near?: Near): Drive => moveOn(w, at, K.IDLE, tide, near, false);
/** Whether it is as good as still, and can be left alone until something moves it. */
export const resting = (a: Drive, b: Drive) =>
  Math.hypot(b.vx, b.vz) < 0.05 &&
  Math.abs(b.vy) < 0.05 &&
  Math.abs(b.turn) < 0.02 &&
  Math.abs(a.y - b.y) < 0.0005 &&
  Math.abs(a.pitch - b.pitch) < 0.0005 &&
  Math.abs(a.roll - b.roll) < 0.0005 &&
  b.up < 0.1;

/** Puts someone in their seat, 0 being the driver's, going as it goes. */
export function sit(b: Jumper, q: Drive, n: number) {
  const s = SPEC[q.kind];
  const at = seatAt(q, s.seats[n]);
  b.x = at.x;
  b.y = at.y;
  b.z = at.z;
  b.vx = q.vx;
  b.vy = q.vy;
  b.vz = q.vz;
  b.ground = true;
  b.crouch = b.climb = b.wade = false;
}
/**
 * The most they are pushed out of one in a tick, and how far they slip along its side as they walk into it, so that
 * whoever only means to go on gets round it.
 */
const PUSH = 0.16;
const SLIP = 0.035;
/** On foot, nobody walks through one: they are pushed out of its side, and knocked aside by one going fast. */
function clearOf(w: World, b: Jumper, near: Near) {
  const h = P.heightOf(b);
  const n = { x: 0, z: 0 };
  for (let i = 0; i < near.length; i += EACH_NEAR) {
    const s = BULK[near[i]];
    const x = near[i + 1];
    const y = near[i + 2];
    const z = near[i + 3];
    const vx = near[i + 5];
    const vz = near[i + 6];
    if (b.y >= y + Math.min(s.high, 2) - 0.1 || b.y + h <= y + s.low) continue;
    const deep = meet(b.x, b.z, 0, 0.3, 0.3, x, z, near[i + 4], s.wide, s.long, n);
    if (!deep) continue;
    const comes = vx * n.x + vz * n.z;
    const hit = comes - b.vx * n.x - b.vz * n.z;
    const go = Math.min(deep, PUSH + Math.max(0, hit) * TICK);
    // The way they are already going along it, or else to its nearer end.
    const along = b.vz * n.x - b.vx * n.z;
    const side = Math.abs(along) > 0.5 ? along : n.x * (b.z - z) - n.z * (b.x - x);
    const slip = b.vx * n.x + b.vz * n.z < -1 ? (side < 0 ? -SLIP : SLIP) : 0;
    b.x += slide(w, 0, n.x * go - n.z * slip, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
    b.z += slide(w, 2, n.z * go + n.x * slip, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
    // It is the craft that has to be going: whoever runs into one that stands there only stops.
    if (Math.min(comes, hit) > 2.5) {
      b.vx = vx * 0.8 + n.x * 4;
      b.vz = vz * 0.8 + n.z * 4;
      if (b.ground) {
        b.vy = Math.min(5, 2.5 + hit * 0.15);
        b.ground = false;
      }
    }
  }
}

/** At the wheel, or in a seat beside it. */
export const drive: Way = (w, b, m, k) => {
  if (b.drive) {
    const q = sway(w, moveOn(w, b.drive, k, b.tide, b.near), b.gale, b.slip);
    b.drive = q;
    sit(b, q, 0);
    // Both hands are on the wheel.
    P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
    return false;
  }
  if (b.seat) {
    // The server puts them in their seat once it has moved, and until then they go on as it went.
    b.x += b.vx * TICK;
    b.y += b.vy * TICK;
    b.z += b.vz * TICK;
    b.ground = true;
    return P.trigger(m, k, b);
  }
  if (b.near) clearOf(w, b, b.near);
  return null;
};
