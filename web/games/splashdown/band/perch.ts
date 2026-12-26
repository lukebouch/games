// Being somewhere for a while: at an instrument, or sat down. The server puts them there when they press G, and from
// then on both sides run this for every control, so that whoever has had enough is off and away in the very tick they
// mean to go, with nothing to press.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import type { Jumper, Way } from '../jumper.ts';
import { WAYS } from './kinds.ts';

export type Perch = {
  /** Which of the match's instruments they are at, or -1 when they only sit. */ i: number;
  /** Where their feet are kept, though they are drawn on what they sit on. */ x: number;
  y: number;
  z: number;
  /** Down low, so that there is as little of them to hit as there looks. */ low?: true;
  /** Ticks so far. */ t: number;
  /** They have let go of whatever they came with, so what they do now they mean. */ free?: true;
  /** How busily they play, how many times they have shown off, and ticks until they may again. */ busy: number;
  more: number;
  wait: number;
  /** Ticks they have been leaning to one side. */ held: number;
};
/**
 * Ticks of leaning to one side that is walking off and no longer only a nod for more or less, ticks after which whoever
 * never let go is walking off, and ticks between one flourish and the next.
 */
const OFF = 16;
const STILL = 45;
const REST = 66;
/** How far something else can have moved them before they are no longer there, in metres. */
const MOVED = 0.7;

export const sat = (i: number, x: number, y: number, z: number, low: boolean): Perch => ({
  i,
  x,
  y,
  z,
  ...(low ? { low } : {}),
  t: 0,
  busy: 0,
  more: 0,
  wait: 0,
  held: 0,
});
/** Stays put, or null as soon as they want to be off, which leaves this very control to take them there. */
export const perched: Way = (_, b, m, k) => {
  const q = b.perch;
  if (!q) return null;
  const push = k.side * k.side + k.fwd * k.fwd;
  const acts = k.b & (K.JUMP | K.FIRE | K.USE);
  const free = q.free || (push < 0.1 && !acts);
  const t = q.t + 1;
  const plays = q.i >= 0;
  const aside = k.side > 0.4 ? 1 : k.side < -0.4 ? -1 : 0;
  let { busy, more, wait, held } = q;
  let off =
    (b.x - q.x) * (b.x - q.x) + (b.z - q.z) * (b.z - q.z) > MOVED * MOVED ||
    b.y > q.y + MOVED ||
    b.y < q.y - MOVED ||
    (!free && t > STILL && push > 0.1);
  if (wait) wait--;
  if (free && !plays) off ||= push > 0.1 || !!acts;
  else if (free) {
    off ||= !!(k.b & K.JUMP) || k.fwd > 0.45 || k.fwd < -0.45 || held > OFF;
    if (!aside) held = 0;
    else if (!held++) {
      busy += aside;
      busy = busy < 0 ? 0 : busy > WAYS - 1 ? WAYS - 1 : busy;
    }
    if (k.b & K.FIRE && !wait) {
      more++;
      wait = REST;
    }
  }
  if (off) {
    delete b.perch;
    return null;
  }
  b.perch = { ...q, t, busy, more, wait, held, ...(free ? { free: true } : {}) };
  b.x = q.x;
  b.y = q.y;
  b.z = q.z;
  b.vx = b.vy = b.vz = 0;
  b.ground = true;
  b.crouch = !!q.low;
  b.climb = b.wade = false;
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  // Their gun goes on loading beside them.
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  return false;
};
export const plays = (b: Jumper) => !!b.perch && b.perch.i >= 0;
