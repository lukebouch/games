// Orders that people give the robots on their side, and which robots take them.
import { eyeOf } from '../../engine/body.ts';
import { cast, lieAt } from '../../engine/world.ts';
import { isRobot } from '../../kit/robots.ts';
import type { Crew } from './crew.ts';
import type { Player } from './match.ts';
import { spotOf, type Spot } from '../../engine/robots/spots.ts';
import { ticks } from './rules.ts';
import type { Order, Reply } from './protocol.ts';

/** Seconds between two orders, for which each is answered, and until the first who takes one sets off and each after. */
const EVERY = 1;
const ANSWERED_FOR = 3;
const HEARD_AFTER = 0.35;
const NEXT_AFTER = 0.12;
/** How far off an order reaches, short of what is aimed at, and into open air, in metres. */
const REACH = 60;
const SHORT = 0.6;
const AHEAD = 24;
/** How many robots take each order, for how many seconds, and whether it is for where they aim or where they stand. */
const TERMS: Record<Order, { most: number; lasts: number; aimed?: boolean }> = {
  'Attack here': { most: 2, lasts: 20, aimed: true },
  'Defend here': { most: 2, lasts: 20, aimed: true },
  'Follow me': { most: 1, lasts: 20 },
  'Help me': { most: 2, lasts: 8 },
  Regroup: { most: 4, lasts: 12 },
};

/** One robot's part in an order. It ends with either's life. */
export type Assignment = {
  by: Player;
  life: number;
  recipientLife: number;
  start: number;
  end: number;
  order: Order;
  target: Spot;
  yaw: number;
  /** Which of those who took it they are. */
  slot: number;
};

/** Resolve the reticle on the server. A level look into open space means a short advance. */
function mark(c: Crew, p: Player): Spot {
  const b = p.body;
  const y = eyeOf(b);
  const dx = -Math.sin(p.yaw) * Math.cos(p.pitch);
  const dz = -Math.cos(p.yaw) * Math.cos(p.pitch);
  const hit = cast(c.m.world, b.x, y, b.z, dx, Math.sin(p.pitch), dz, REACH);
  const d = hit ? Math.max(0, hit.dist - SHORT) : AHEAD;
  const x = b.x + dx * d;
  const z = b.z + dz * d;
  return { x, y: hit ? hit.y : lieAt(c.m.world, x, z), z };
}

export class Orders {
  private jobs = new WeakMap<Player, Assignment>();
  private replies = new WeakMap<Player, Reply>();
  reply(p: Player, now: number) {
    const r = this.replies.get(p);
    return r && now - r.at < ticks(ANSWERED_FOR) ? r : undefined;
  }
  current(c: Crew, p: Player) {
    const j = this.jobs.get(p);
    if (!j || j.end <= c.m.ticks || !p.alive || p.life !== j.recipientLife || c.m.flags?.held(p)) return;
    const h = j.by;
    if (h.alive && !h.away && h.life === j.life && h.team === p.team && c.m.find(h.id) === h) return j;
  }
  private may({ m }: Crew, p: Player) {
    const last = this.replies.get(p);
    if (last && m.ticks - last.at < ticks(EVERY)) return false;
    return !!m.teams && m.phase.is('play') && p.alive && !p.away && !isRobot(p.id);
  }
  issue(c: Crew, p: Player, order: Order) {
    const { m } = c;
    if (!this.may(c, p)) return;
    const at = m.ticks;
    const { most, lasts, aimed } = TERMS[order];
    const target = aimed ? mark(c, p) : spotOf(p.body);
    const bots = c.mates(p).filter(q => isRobot(q.id) && !m.flags?.held(q));
    for (const q of bots) {
      if (this.jobs.get(q)?.by === p) this.jobs.delete(q);
    }
    const distance = (q: Player) => Math.hypot(q.body.x - target.x, q.body.z - target.z);
    const chosen = bots
      .filter(q => !this.current(c, q))
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, most);
    chosen.forEach((q, slot) =>
      this.jobs.set(q, {
        by: p,
        life: p.life,
        recipientLife: q.life,
        order,
        target,
        yaw: p.yaw,
        slot,
        start: at + ticks(HEARD_AFTER + slot * NEXT_AFTER),
        end: at + ticks(lasts),
      }),
    );
    this.replies.set(p, { at, order, bots: chosen.map(q => q.id) });
  }
}
