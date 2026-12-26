import { eyeOf } from '../../engine/body.ts';
import { cast, lieAt } from '../../engine/world.ts';
import { isRobot } from '../../kit/robots.ts';
import type { Crew } from './crew.ts';
import type { Player } from './match.ts';
import type { Spot } from '../../engine/robots/spots.ts';
import { ticks } from './rules.ts';
import type { Order, Reply } from './protocol.ts';

export type Assignment = {
  by: Player;
  life: number;
  recipientLife: number;
  start: number;
  end: number;
  order: Order;
  target: Spot;
  yaw: number;
  slot: number;
};

/** Resolve the reticle on the server. A level look into open space means a short advance. */
function mark(c: Crew, p: Player): Spot {
  const b = p.body;
  const y = eyeOf(b);
  const dx = -Math.sin(p.yaw) * Math.cos(p.pitch);
  const dz = -Math.cos(p.yaw) * Math.cos(p.pitch);
  const hit = cast(c.m.world, b.x, y, b.z, dx, Math.sin(p.pitch), dz, 60);
  const d = hit ? Math.max(0, hit.dist - 0.6) : 24;
  const x = b.x + dx * d;
  const z = b.z + dz * d;
  return { x, y: hit ? hit.y : lieAt(c.m.world, x, z), z };
}

export class Orders {
  private jobs = new WeakMap<Player, Assignment>();
  private replies = new WeakMap<Player, Reply>();
  reply(p: Player, now: number) {
    const r = this.replies.get(p);
    return r && now - r.at < ticks(3) ? r : undefined;
  }
  current(c: Crew, p: Player) {
    const j = this.jobs.get(p);
    if (!j || j.end <= c.m.ticks || !p.alive || p.life !== j.recipientLife || c.m.flags?.held(p)) return;
    const h = j.by;
    if (h.alive && !h.away && h.life === j.life && h.team === p.team && c.m.find(h.id) === h) return j;
  }
  issue(c: Crew, p: Player, order: Order) {
    const m = c.m;
    const at = m.ticks;
    const last = this.replies.get(p);
    if (!m.teams || !m.phase.is('play') || !p.alive || p.away || isRobot(p.id) || (last && at - last.at < ticks(1)))
      return;
    const target =
      order === 'Attack here' || order === 'Defend here' ? mark(c, p) : { x: p.body.x, y: p.body.y, z: p.body.z };
    const bots = c.mates(p).filter(q => isRobot(q.id) && !m.flags?.held(q));
    for (const q of bots) {
      if (this.jobs.get(q)?.by === p) this.jobs.delete(q);
    }
    const distance = (q: Player) => Math.hypot(q.body.x - target.x, q.body.z - target.z);
    const count = order === 'Regroup' ? 4 : order === 'Follow me' ? 1 : 2;
    const chosen = bots
      .filter(q => !this.current(c, q))
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, count);
    chosen.forEach((q, slot) =>
      this.jobs.set(q, {
        by: p,
        life: p.life,
        recipientLife: q.life,
        order,
        target,
        yaw: p.yaw,
        slot,
        start: at + ticks(0.35 + slot * 0.12),
        end: at + ticks(order === 'Help me' ? 8 : order === 'Regroup' ? 12 : 20),
      }),
    );
    this.replies.set(p, { at, order, bots: chosen.map(q => q.id) });
  }
}
