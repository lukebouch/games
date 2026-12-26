// What the animals do about the great wave (wave/), which they know of before anybody else does.
import type { Place } from '../haunts.ts';
import { can, cellAt, depthAt, floorAt, route } from '../land.ts';
import { BOLT, ticks } from '../way.ts';
import { burst } from './air.ts';
import { sink } from './burrows.ts';
import { among } from './graze.ts';
import type { Herd, Wild } from './wild.ts';

/**
 * How high up a herd is safe from it, in metres, how many seconds after that sets off they know of it, which is well
 * before it gets here, and how long they stay off low ground.
 */
const HIGH = 9;
const KNOW = [5, 15] as const;
const KEEP_OFF = 95;

/** It has set off, or is over. */
export function heed(w: Wild, on: boolean, now: number) {
  for (const h of w.herds) {
    h.heed = on && floorAt(w.land, h.x, h.z) < HIGH ? now + ticks(w.span(...KNOW)) : undefined;
    // Home again, once it is over.
    if (!on && h.low) {
      h.home = h.low;
      h.low = undefined;
      h.move = now + ticks(w.span(4, 30));
    }
  }
}
/** Those whose life is off the ground or in the water stay where they are. */
const STAYS: readonly string[] = ['soar', 'cave', 'crag', 'shore'];
/** Up off the shore, all together: the birds into the air, the crabs into the sand and everybody else uphill. */
export function uphill(w: Wild, h: Herd) {
  const { k } = h;
  const now = w.host.ticks;
  if (k.name === 'crab') {
    for (const a of h.all) {
      if (!a.under) sink(w, a, KEEP_OFF, w.rnd() * 40);
    }
    return;
  }
  if (k.life === 'perch') return burst(w, h, { x: h.x + 1, z: h.z });
  if (STAYS.includes(k.life) || k.needs.float !== undefined) return;
  const to = highGround(w, h);
  if (!to) return;
  const from = { x: h.x, z: h.z };
  h.low = h.home;
  h.home = [to.x, to.z, 9];
  h.move = now + ticks(KEEP_OFF);
  h.calm = now + ticks(8);
  if (k.life === 'flock') return burst(w, h, from);
  h.x = to.x;
  h.z = to.z;
  h.all.forEach((a, i) => {
    if (!w.away(a) && !a.mad) w.send(a, BOLT, among(w, h, to, i), w.span(4, 10), i * 5 + w.rnd() * 6);
  });
}
/** The nearest that is high enough, or else the highest there is, of what they can get to. */
function highGround(w: Wild, h: Herd): Place | null {
  const { land: l, rnd } = w;
  const { needs, life } = h.k;
  const flies = life === 'flock';
  const reach = flies ? 110 : 48;
  let to: Place | null = null;
  let best = -Infinity;
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 10 + rnd() * reach;
    const p = { x: h.x + Math.sin(a) * d, z: h.z + Math.cos(a) * d };
    const c = cellAt(l, p.x, p.z);
    if (!can(l, needs, c) || depthAt(l, c)) continue;
    const y = l.y[c];
    if (y < HIGH && y - floorAt(l, h.x, h.z) <= 2) continue;
    const score = y >= HIGH ? 100 - d : y;
    if (score > best && (flies || route(l, needs, h.x, h.z, p.x, p.z))) {
      best = score;
      to = p;
    }
  }
  return to;
}
