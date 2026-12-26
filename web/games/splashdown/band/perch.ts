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
/** Whether they mean to be off, whatever they came with still held down. */
function leaves(b: Jumper, q: Perch, k: K.Control, free: boolean, t: number) {
  const push = pushOf(k);
  if ((b.x - q.x) * (b.x - q.x) + (b.z - q.z) * (b.z - q.z) > MOVED * MOVED || b.y > q.y + MOVED || b.y < q.y - MOVED)
    return true;
  if (!free) return t > STILL && push > 0.1;
  if (q.i < 0) return push > 0.1 || actsOf(k);
  return !!(k.b & K.JUMP) || k.fwd > 0.45 || k.fwd < -0.45 || q.held > OFF;
}
const pushOf = (k: K.Control) => k.side * k.side + k.fwd * k.fwd;
const actsOf = (k: K.Control) => !!(k.b & (K.JUMP | K.FIRE | K.USE));
/** How they play now: leaning to a side is a nod for more or less, and firing shows off. */
function plied(q: Perch, k: K.Control): Pick<Perch, 'busy' | 'more' | 'wait' | 'held'> {
  let { busy, more, wait, held } = q;
  const aside = k.side > 0.4 ? 1 : k.side < -0.4 ? -1 : 0;
  if (wait) wait--;
  if (!aside) held = 0;
  else if (!held++) busy = Math.min(WAYS - 1, Math.max(0, busy + aside));
  if (k.b & K.FIRE && !wait) {
    more++;
    wait = REST;
  }
  return { busy, more, wait, held };
}
/** Stays put, or null as soon as they want to be off, which leaves this very control to take them there. */
export const perched: Way = (_, b, m, k) => {
  const q = b.perch;
  if (!q) return null;
  const free = q.free || (pushOf(k) < 0.1 && !actsOf(k));
  const t = q.t + 1;
  if (leaves(b, q, k, free, t)) {
    delete b.perch;
    return null;
  }
  const how = free && q.i >= 0 ? plied(q, k) : { busy: q.busy, more: q.more, wait: q.wait && q.wait - 1, held: q.held };
  b.perch = { ...q, t, ...how, ...(free ? { free: true } : {}) };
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
