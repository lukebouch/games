// Two single-seat carnival rides. Both leave and return to their own pad. They go straight up until
// clear of the stalls. The saucer then banks out over the park and the rocket drops in three bounds.
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import type { Kind } from '../gear.ts';
import type { Jumper } from '../jumper.ts';

export const PADS = [
  { x: 176, y: 1.5, z: 147, name: 'Sky Saucer', prize: 'jets', colour: '#22d5ce' },
  { x: 198, y: 1.5, z: 183, name: 'Star Drop', prize: 'goldRifle', colour: '#ff5360' },
] as const satisfies readonly { x: number; y: number; z: number; name: string; prize: Kind; colour: string }[];
export const TRIP = 10;
export type Flight = { on: 'fair'; n: number; start: number; t: number };

export function midwayAt(n: number, t: number) {
  const pad = PADS[n];
  const s = t * TICK;
  const lift = ease(Math.min(s, TRIP - s) / 2);
  let x: number = pad.x;
  let y = pad.y + 0.32;
  let z: number = pad.z;
  if (n === 0) {
    const u = ease((s - 1.5) / (TRIP - 3));
    const turn = 2 * Math.PI * u;
    x += 20 * Math.sin(turn);
    z += 20 * (1 - Math.cos(turn));
    y += 35 * lift + (11 * (1 - Math.cos(turn))) / 2;
  } else {
    y +=
      64 * lift -
      44 * ease((s - 3) / 1.5) +
      23 * ease((s - 4.5) / 1.4) -
      32 * ease((s - 5.9) / 1.2) +
      12 * ease((s - 7.1) / 0.9) +
      41 * ease((s - 8) / 2);
  }
  return { x, y, z };
}

/** Go by server ticks even if a control is late. A browser can advance one more from the last one it got. */
export function carryOn(b: Jumper, rail: Flight, tick?: number) {
  const t = Math.min(TRIP / TICK, tick === undefined ? rail.t + 1 : tick - rail.start);
  b.rail = { ...rail, t };
  Object.assign(b, midwayAt(rail.n, t));
  b.vx = b.vy = b.vz = 0;
  b.climb = b.wade = b.ground = b.crouch = false;
}
