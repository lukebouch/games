// Freeze Tag. A teammate can bring someone back beside them, before their usual trip back to base.
import { fits } from '../../engine/body.ts';
import { HALF } from '../../engine/numbers.ts';
import { baseAt, cast, segment, type World } from '../../engine/world.ts';
import type { PaintballMatch } from './match.ts';
import type { Player } from './players.ts';
import { THAW, THAW_REACH } from './rules.ts';

export type Ice = {
  x: number;
  y: number;
  z: number;
  since: number;
  /** Who is thawing them, if anyone, and for how many ticks in a row. */
  by?: number;
  warm: number;
};

/** Even a tag in mid-air leaves somewhere to go to on the ground below. */
export function freeze(world: World, { body }: Player, since: number): Ice {
  const { x, y, z } = body;
  const below = !body.ground && cast(world, x, y + 0.1, z, 0, -1, 0, 256);
  return { x, y: below ? below.y : y, z, since, warm: 0 };
}

function reaches(w: World, p: Player, ice: Ice) {
  const { x, y, z, ride } = p.body;
  if (ride || Math.abs(y - ice.y) > 1.5 || Math.hypot(x - ice.x, z - ice.z) > THAW_REACH) return false;
  return !baseAt(w, x, y, z) && !segment(w, x, y + 0.8, z, ice.x, ice.y + 0.8, ice.z);
}

/** The one already doing it takes priority. Someone who just got back can't thaw a neighbour on the same tick. */
function rescuer(m: PaintballMatch, p: Player, ice: Ice) {
  if (p.away) return;
  let first: Player | undefined;
  for (const q of m.players) {
    if (p.team !== q.team || !q.alive || q.away || !reaches(m.world, q, ice)) continue;
    if (q.id === ice.by) return q;
    first ??= q;
  }
  return first;
}

/** One robot heads for the nearest rescue it has time for. Leave someone already being helped to their helper. */
export function rescueFor(m: PaintballMatch, p: Player) {
  let closest: Ice | null = null;
  let best = Infinity;
  for (const q of m.players) {
    const { ice } = q;
    if (!ice || p.team !== q.team || q.away) continue;
    if (ice.by === p.id) return ice;
    if (ice.by) continue;
    const distance = ({ body }: Player) => Math.hypot(body.x - ice.x, body.y - ice.y, body.z - ice.z);
    const d = distance(p);
    // Allow five metres of running each second before the last, which they'll spend thawing.
    if (d >= best || d > Math.min(26, THAW_REACH + ((q.back - THAW) * 5) / THAW)) continue;
    if (m.players.some(o => o !== p && o.alive && o.bot && o.team === p.team && distance(o) < d)) continue;
    best = d;
    closest = ice;
  }
  return closest;
}

/** Stand clear of the rescuer's eyes. Try either side and behind them, or return to base in a tight spot. */
export function beside(m: PaintballMatch, by: Player) {
  const { world } = m;
  const { x, y, z } = by.body;
  for (const turn of [0, 4, 1, 3, 2]) {
    const a = by.yaw - (turn * Math.PI) / 4;
    const dx = 1.5 * Math.cos(a);
    const dz = -1.5 * Math.sin(a);
    if (Math.abs(x + dx) + HALF > world.w / 2 || Math.abs(z + dz) + HALF > world.d / 2) continue;
    const at = cast(world, x + dx, y + 0.5, z + dz, 0, -1, 0, 1.5);
    if (!at || !fits(world, at.x, at.y, at.z) || baseAt(world, at.x, at.y, at.z)) continue;
    if (segment(world, x, y + 0.8, z, at.x, at.y + 0.8, at.z)) continue;
    if (m.players.some(q => q.alive && Math.hypot(q.body.x - at.x, q.body.y - at.y, q.body.z - at.z) < 1.1)) continue;
    return { x: at.x, y: at.y, z: at.z, yaw: by.yaw };
  }
}

/** A team's time is pooled, so two people frozen for half a second earn one point. */
export function thaw(m: PaintballMatch, back: (p: Player, by?: Player) => void) {
  const returns: { p: Player; by?: Player }[] = [];
  for (const p of m.players) {
    const ice = p.ice;
    if (!ice || ice.since === m.ticks) continue;
    m.tally[1 - p.team]++;
    const by = rescuer(m, p, ice);
    if (by?.id !== ice.by) ice.warm = 0;
    ice.by = by?.id;
    if (by) ice.warm++;
    p.back--;
    if (ice.warm >= THAW || !p.back) {
      p.ice = undefined;
      p.back = 0;
      if (!p.away) returns.push({ p, by: ice.warm >= THAW ? by : undefined });
    }
  }
  for (const { p, by } of returns) back(p, by);
}
