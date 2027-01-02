// What all craft have in common in how they go: turning, going along, coming to rest, and how a motor pulls. How each
// kind goes is in wheels.ts, afloat.ts, dive.ts and soar.ts.
// The server and browsers both run it, so it goes only by the world, the craft and the control.
import * as K from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import { angle, clamp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Tide } from '../sea/surface.ts';
import { CEILING, SPEC } from './craft.ts';
import { BOOST, type Drive } from './drive.ts';
import {
  BIT,
  GRAVITY,
  PIVOTS,
  TOUCHES,
  comeOut,
  pivot,
  pivotTo,
  scramble,
  slideAlong,
  strain,
  type Fits,
  type Search,
} from './motion.ts';
import { against, type Near } from './solid.ts';

/** One tick of a craft. `q` is a copy of `from`, and is changed. `near` is the other craft about it. */
export type Going = {
  w: World;
  q: Drive;
  from: Readonly<Drive>;
  k: K.Control;
  tide: Tide | undefined;
  near: Near | undefined;
  /** Whether anyone is at the wheel. */
  manned: boolean;
};

/** How much of its speed into a wall it keeps, coming back off it. */
const BOUNCE = 0.22;
/** The most it is lifted in a tick, in metres. */
const LIFT = 0.3;
/** Seconds that a full boost lasts, and that it takes to come back. */
const LASTS = 2.2;
const REFILL = 7;
export const STUCK: Search = { out: 5, top: CEILING, turned: false };

/** Turns it as fast as it turns now, if it has room to. */
export function turnRound(q: Drive, fits: Fits, near: Near | undefined) {
  const by = q.turn * TICK;
  if (!by) return;
  const was = against(q.kind, q.x, q.y, q.z, q.yaw, near);
  const reach = SPEC[q.kind].long * 0.6;
  const yaw = angle(q.yaw + by);
  for (let i = 0; i < PIVOTS; i++) {
    pivotTo(q, yaw, reach, i);
    const { x, z } = pivot;
    if (against(q.kind, x, q.y, z, yaw, near) > Math.max(was, 0.01) || !fits(x, q.y, z, yaw)) continue;
    q.x = x;
    q.z = z;
    q.yaw = yaw;
    return;
  }
  q.turn *= 0.3;
}

/** The side of the other craft it has met: which way it faces, and how fast that craft goes. */
const side = { x: 0, z: 0, vx: 0, vz: 0 };
const step = { x: 0, z: 0 };
/** Takes it along as far as there is room, sliding along what is in the way and coming back off it a little. */
export function goAlong(q: Drive, fits: Fits, near: Near | undefined) {
  const dx = q.vx * TICK;
  const dz = q.vz * TICK;
  const bits = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / BIT);
  let was = 0;
  const ok = (x: number, z: number) =>
    against(q.kind, x, q.y, z, q.yaw, near, side) <= Math.max(was - 0.0001, TOUCHES) && fits(x, q.y, z, q.yaw);
  step.x = dx / bits;
  step.z = dz / bits;
  for (let i = 0; i < bits; i++) {
    was = against(q.kind, q.x, q.y, q.z, q.yaw, near);
    if (ok(q.x + step.x, q.z + step.z)) {
      q.x += step.x;
      q.z += step.z;
    } else if (against(q.kind, q.x + step.x, q.y, q.z + step.z, q.yaw, near, side) > TOUCHES) {
      // Off another craft: it loses what speed it had into it, and is turned along its side.
      const into = (q.vx - side.vx) * side.x + (q.vz - side.vz) * side.z;
      if (into < 0) {
        q.vx -= side.x * into * (1 + BOUNCE);
        q.vz -= side.z * into * (1 + BOUNCE);
      }
      step.x = (q.vx * TICK) / bits;
      step.z = (q.vz * TICK) / bits;
      if (ok(q.x + step.x, q.z + step.z)) {
        q.x += step.x;
        q.z += step.z;
      }
    } else if (!slideAlong(q, step, ok, BOUNCE)) {
      q.vx *= -BOUNCE;
      q.vz *= -BOUNCE;
      break;
    }
  }
}

/** Whether a boost is on. Uses it up, or fills it again. */
export function boosting(q: Drive, k: K.Control, can: boolean): boolean {
  const asked = !!(k.b & K.JUMP);
  const on = can && asked && q.fuel > (q.on & BOOST ? 0 : 0.02) && k.fwd > 0.1;
  const idle = asked ? 0 : TICK / REFILL;
  q.fuel = clamp(q.fuel + (on ? -TICK / LASTS : idle), 0, 1);
  if (on) q.on |= BOOST;
  return on;
}
/** How much higher it may climb for having got nowhere. */
export function climbsMore({ q, k, manned }: Going): number {
  strain(q, manned && Math.abs(k.fwd) > 0.3 && Math.hypot(q.vx, q.vz) < 0.7);
  return scramble(q) * 1.3;
}

/**
 * Lets it come to rest at its new height, and tilts it to `nose` if it has room for that. If it hasn't room, it stays
 * as high as it was, or where it was. `on` is what would hold it up here, and `tilted` gives whether it fits with its
 * nose up by the sine of that.
 */
export function settle({ q, from }: Going, on: number, nose: number, fits: Fits, tilted: (rise: number) => Fits) {
  if (!fits(q.x, q.y, q.z, q.yaw)) {
    // Something under or over its middle is in the way.
    const to = q.y;
    q.y = from.y;
    q.up = q.y - on;
    // Held down by a branch, on a slope, it may still go whichever way doesn't take it further in.
    if (on - q.y < Math.max(0.4, 0.0001 - from.up) && fits(q.x, q.y, q.z, q.yaw)) q.vy = 0;
    else if (fits(from.x, from.y, from.z, from.yaw)) {
      q.x = from.x;
      q.z = from.z;
      q.yaw = from.yaw;
      q.vx *= -BOUNCE;
      q.vz *= -BOUNCE;
      q.vy = 0;
      q.turn = 0;
    } else {
      q.y = to;
      comeOut(q, fits, STUCK);
    }
  }
  if (tilted(Math.sin(nose))(q.x, q.y, q.z, q.yaw)) q.pitch = nose;
}

/**
 * How a motor pulls: the most it does forward and back, how fast it gets there, how it brakes, and how it slows when
 * nothing is asked of it.
 */
export type Motor = { top: number; back: number; go: number; brake: number; drag: number };
/** How fast it goes along the way it points, changed by what is asked of it for a tick. */
export function pull(v: number, ask: number, { top, back, go, brake, drag }: Motor): number {
  if (Math.abs(ask) < 0.05) return toward(v, 0, drag * TICK);
  if (ask * v < -0.2) return toward(v, 0, brake * TICK);
  const most = ask > 0 ? top * Math.min(1, ask) : back * Math.max(-1, ask);
  if (Math.abs(v) > Math.abs(most)) return v - Math.sign(v) * Math.min(Math.abs(v) - Math.abs(most), drag * 1.5 * TICK);
  // It pulls away hard, and gains the last of its speed slowly.
  return v + Math.sign(ask) * Math.min(Math.abs(most - v), go * TICK * (1.08 - (v / (ask > 0 ? top : back)) ** 2));
}

/** A spring under it, which can only push: how stiff it is, how it is damped, and how far it can sink in. */
export type Spring = { stiff: number; damp: number; give: number };
/** What holds it up, `on` being where that is and `rise` how fast it is coming up at it. */
export function bob(q: Drive, on: number, rise: number, { stiff, damp, give }: Spring) {
  const was = q.y;
  const gap = q.y - on;
  const a = gap < 0.16 ? Math.max(-GRAVITY, -stiff * stiff * gap - 2 * damp * stiff * (q.vy - rise)) : -GRAVITY;
  q.vy = clamp(q.vy + a * TICK, -30, 16);
  q.y += q.vy * TICK;
  // However far under it is, it is lifted no faster than this, so that it clambers up onto things and never pops.
  if (q.y < on - give) {
    q.y = Math.min(on - give, Math.max(q.y, was + LIFT));
    q.vy = Math.max(q.vy, Math.min(9, rise * 0.75), 0);
  }
  q.up = q.y - on;
}
