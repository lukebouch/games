// What a steed does when it is left to itself, as if somebody had the reins: grazing about its home, and for the dolphin
// going round and about and having a look at whoever is in the water.
import { angle, clamp } from '../../../kit/math.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { jumper, type Host } from '../parts.ts';
import { onTrack } from '../railway/line.ts';
import { beside } from '../wildlife/haunts.ts';
import { route } from '../wildlife/land.ts';
import { SPEC, type Name } from './kinds.ts';
import { GRAZES } from './move.ts';
import { NEEDS, OVER, seconds, type Mount, type Stable } from './stable.ts';

/** How fast each goes about by itself, in metres a second. */
const STROLL: Record<Name, number> = { horse: 1.5, bison: 1.1, ostrich: 1.7, tortoise: 0.55, moose: 1.2, dolphin: 4.5 };
/** How far off a dolphin notices somebody in the water, and how near it comes to them. */
const CURIOUS = 34;
const COMES = 1.5;
/** Further than this from the edge of its home, in metres, it goes back there. */
const ASTRAY = 6;

/** What it does this tick. It may put its head down to graze, or up again. */
export function mind(host: Host, stable: Stable, m: Mount): K.Control {
  if (m.at.kind === 'dolphin') return swims(host, stable, m);
  if (m.way.length) return follows(host, stable, m) ?? { ...K.IDLE, yaw: m.at.yaw };
  if (host.ticks > m.until && !m.hitched) looksAbout(host, stable, m);
  return { ...K.IDLE, yaw: m.at.yaw };
}
/** Along the way it is going, or null once it is there or has tried for long enough. */
function follows({ ticks }: Host, stable: Stable, m: Mount): K.Control | null {
  const { x, z, kind } = m.at;
  const [toX, toZ] = m.way;
  const last = m.way.length <= 2;
  if (ticks > m.till) {
    m.way = [];
    m.until = ticks + seconds(stable.span(2, 5));
    return null;
  }
  if (Math.hypot(toX - x, toZ - z) < (last ? 0.7 : 1.1)) {
    m.way = m.way.slice(2);
    if (last) m.until = ticks + seconds(stable.span(7, 20));
    return null;
  }
  const hurries = ticks < m.balks + 60 ? 2 : 1;
  return { ...K.IDLE, yaw: Math.atan2(x - toX, z - toZ), fwd: Math.min(1, (STROLL[kind] * hurries) / SPEC[kind].top) };
}
/** Finds somewhere near by to go next, or stays and grazes. */
function looksAbout({ ticks, rnd, world }: Host, stable: Stable, m: Mount) {
  const q = m.at;
  m.until = ticks + seconds(stable.span(6, 14));
  const [homeX, homeZ, reach] = m.home;
  const needs = (onTrack(world, q.x, q.y, q.z, 1) ? OVER : NEEDS)[q.kind];
  const far = Math.hypot(homeX - q.x, homeZ - q.z);
  const astray = far > reach + ASTRAY;
  const to = astray ? { x: homeX, z: homeZ } : beside(stable.land, needs, q, 9, rnd, 3);
  if (!to || (!astray && Math.hypot(to.x - homeX, to.z - homeZ) >= reach + 2)) {
    m.at = { ...q, on: (q.on & ~GRAZES) | (rnd() < 0.75 ? GRAZES : 0) };
    return;
  }
  const way = route(stable.land, needs, q.x, q.z, to.x, to.z, 10);
  if (way) {
    m.way = way;
    m.till = ticks + seconds(10 + (far / STROLL[q.kind]) * 1.6);
  } else if (astray) m.home = [q.x, q.z, 6];
}

/** Whoever is nearest in the water, and how far off, unless it has something against them. */
function nearestSwimmer(host: Host, m: Mount): [Player, number] | null {
  let near: Player | null = null;
  let best = CURIOUS;
  for (const p of host.players) {
    const b = jumper(p);
    if (!p.alive || !b.swim || (p.id === m.hates && host.ticks < m.grudge)) continue;
    const d = Math.hypot(b.x - m.at.x, b.z - m.at.z);
    if (d < best) {
      best = d;
      near = p;
    }
  }
  return near && [near, best];
}
/** Round and about, leaping now and then, and over to have a look at anyone who is in the water. */
function swims(host: Host, stable: Stable, m: Mount): K.Control {
  const q = m.at;
  const now = host.ticks;
  const swimmer = now > m.sulks ? nearestSwimmer(host, m) : null;
  if (swimmer) {
    // It stops beside them, side on, for them to take hold of its fin.
    const [{ body }, far] = swimmer;
    if (far < COMES + 0.9) return { ...K.IDLE, yaw: q.yaw };
    return { ...K.IDLE, yaw: Math.atan2(q.x - body.x, q.z - body.z), fwd: clamp((far - COMES) / 14, 0.12, 0.75) };
  }
  if (now > m.until) {
    m.until = now + seconds(stable.span(7, 16));
    m.till = now + 2;
  }
  const [homeX, homeZ, reach] = m.home;
  const back = Math.atan2(q.x - homeX, q.z - homeZ);
  const out = Math.hypot(q.x - homeX, q.z - homeZ);
  return {
    ...K.IDLE,
    yaw: out > reach * 0.8 ? back : angle(back + Math.PI / 2 - (reach * 0.55 - out) * 0.05),
    // It gathers speed for its next leap.
    fwd: m.until - now < 60 ? 0.8 : STROLL.dolphin / SPEC.dolphin.top,
    b: m.till > now ? K.JUMP : 0,
  };
}
