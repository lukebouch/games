// How the thunderbird goes about the sky: round and round over somewhere, clear of whatever stands there.
import { cast, type World } from '../../../../engine/world.ts';
import type { Place } from '../haunts.ts';
import { REACT } from '../herds.ts';
import { middleAt } from '../herds/air.ts';
import { floorAt, tenths } from '../land.ts';
import { SOAR, ticks } from '../way.ts';
import type { Body } from './body.ts';

/** How wide it circles, in tenths of a metre, and how wide as it goes for good, which tells the one from the other. */
export const CIRCLES = 130;
const LEAVES = 131;
/** How far it keeps over whatever is under it, in metres, and how far it goes from its peaks. */
const CLEAR = 9;
const ROAMS = 55;

/**
 * The top of whatever stands highest where it would be circling, roofs and treetops and all, though a thin mast may
 * be missed.
 */
export function tallest(w: World, x: number, z: number): number {
  const from = 150;
  let top = 0;
  for (let i = -9; i <= 9; i++) {
    for (let k = -9; k <= 9; k++) {
      const q = i * i + k * k < 84 ? cast(w, x + i * 2.4, from, z + k * 2.4, 0, -1, 0, from) : null;
      if (q && q.y > top) top = q.y;
    }
  }
  return top;
}
/** It comes to circle over somewhere, though not far from its peaks. */
export function circle(b: Body, over: Place) {
  const { home, land } = b;
  const { world, ticks: now } = b.host;
  const dx = over.x - home[0];
  const dz = over.z - home[1];
  const f = Math.min(1, ROAMS / (Math.hypot(dx, dz) || 1));
  const t = now + REACT;
  const x = home[0] + dx * f;
  const z = home[1] + dz * f;
  const mid = middleAt(b.act, t);
  // High enough there, and high enough all the way over.
  const x0 = mid(2) / 10;
  const z0 = mid(3) / 10;
  const y0 = mid(4) / 10;
  let y = Math.max(floorAt(land, x, z) + 13, tallest(world, x, z) + CLEAR);
  for (const g of [0.2, 0.35, 0.5, 0.65, 0.8])
    y = Math.max(y, y0 + (tallest(world, x0 + (x - x0) * g, z0 + (z - z0) * g) + CLEAR - y0) / g);
  b.act = [SOAR, t, mid(2), mid(3), mid(4), tenths(x), tenths(z), tenths(y), CIRCLES];
}
export const flyingOff = (b: Body) => b.act[8] === LEAVES;
/** Straight out to sea, and up. */
export function flyOff(b: Body) {
  const { act, home } = b;
  const t = b.from();
  const out = Math.atan2(home[0], home[1]);
  const x = tenths(Math.sin(out) * 520);
  const z = tenths(Math.cos(out) * 520);
  b.act = [SOAR, t, ...act.slice(5, 8), x, z, act[7] + 500, LEAVES];
  b.until = t + ticks(20);
}
