// A team's latest call to look somewhere. The server knows who aimed, where, and when.
import { clamp } from '../../kit/math.ts';
import { index } from '../../kit/validate.ts';
import { MAP_UNITS, type MapMark } from '../control.ts';
import { eyeOf } from '../body.ts';
import { ticks } from '../numbers.ts';
import { cast, lieAt, type World } from '../world.ts';
import type { Ping } from './events.ts';
import type { Fighter } from './fighters.ts';
import { sent } from './states.ts';

/** Metres to look along the sight line, and to advance if there's nothing there. */
const REACH = 60;
const AHEAD = 24;

/** Just the scenery, so a ping never detects a hidden opponent. Leave a little room for a robot following an order. */
export function aimSpot(w: World, p: Fighter, short = 0, reach = REACH) {
  const b = p.body;
  const y = eyeOf(b);
  const dx = -Math.sin(p.yaw) * Math.cos(p.pitch);
  const dz = -Math.cos(p.yaw) * Math.cos(p.pitch);
  const hit = cast(w, b.x, y, b.z, dx, Math.sin(p.pitch), dz, reach);
  const d = hit ? Math.max(0, hit.dist - short) : AHEAD;
  const x = b.x + dx * d;
  const z = b.z + dz * d;
  return { x, y: hit ? hit.y : lieAt(w, x, z), z };
}

export const MARK = { x: index(MAP_UNITS + 1), z: index(MAP_UNITS + 1) };

/** The top of the scenery shown on the map, never another player. */
function onMap(w: World, mark: MapMark) {
  const x = (mark.x / MAP_UNITS - 0.5) * w.w;
  const z = (mark.z / MAP_UNITS - 0.5) * w.d;
  const hit = cast(w, x, w.ceiling, z, 0, -1, 0, w.ceiling + 50);
  return { x, y: hit?.y ?? lieAt(w, x, z), z };
}

const LASTS = ticks(6);
const BETWEEN = ticks(1);
const READ_FOR = ticks(0.5);

export class Pings {
  private last = new WeakMap<Fighter, number>();
  private side = new Map<number, Ping>();

  mark(w: World, p: Fighter, now: number, target?: number | MapMark) {
    const old = this.side.get(p.team);
    if (p.away || p.bot || !p.alive || (old && now - old.at < READ_FOR)) return;
    if (now - (this.last.get(p) ?? -BETWEEN) < BETWEEN) return;
    this.last.set(p, now);
    const spot = typeof target === 'object' ? onMap(w, target) : aimSpot(w, p, 0, target);
    spot.x = clamp(spot.x, -w.w / 2, w.w / 2);
    spot.z = clamp(spot.z, -w.d / 2, w.d / 2);
    // A second call on your own spot takes it down. A teammate can always leave theirs there instead.
    if (
      old?.by === p.id &&
      now - old.at < LASTS &&
      Math.hypot(old.p[0] - spot.x, old.p[1] - spot.y, old.p[2] - spot.z) < 2
    ) {
      this.side.delete(p.team);
      return;
    }
    this.side.set(p.team, { at: now, by: p.id, p: sent(spot) });
  }
  for(p: Fighter, now: number) {
    const ping = this.side.get(p.team);
    return ping && now - ping.at < LASTS && p.alive && !p.away ? ping : undefined;
  }
  forget(p: Fighter) {
    if (this.side.get(p.team)?.by === p.id) this.side.delete(p.team);
  }
  clear() {
    this.side.clear();
  }
}
