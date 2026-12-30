// Where each robot means to come down, when it leaves the plane for there, and how it steers on the way.
import { clamp } from '../../../kit/math.ts';
import type { Step } from '../../../engine/inbox.ts';
import { lieAt } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { IDLE, holding, tidy } from '../fight/messages.ts';
import { RUN } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { BEYOND, LIP, PACE, headingOf, ticksOf } from '../flight.ts';
import type { Splashdown } from '../match.ts';
import { jumper, type Spot } from '../parts.ts';
import { steer } from '../pilot.ts';
import { chartOf } from '../chart.ts';

/**
 * How far from the plane's line they pick somewhere to land, and how far is far enough from where the other side's
 * robots will, in metres.
 */
const STRAY = 190;
const SPREAD = 110;
/** Where they mean to come down, and the ticks aloft at which they leave the plane. */
type Aim = { to: Spot; at: number };

export class Jumps {
  private readonly m: Splashdown;
  private readonly aims = new Map<number, Aim>();
  constructor(m: Splashdown) {
    this.m = m;
  }
  /**
   * Settles on somewhere with something to find, near enough the plane's way and as far as can be from where the other
   * side's robots are coming down.
   */
  pick(p: Player) {
    const { flight, players, teams, rnd, world } = this.m;
    const { loot, places } = chartOf(world);
    const yaw = headingOf(flight);
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    const taken = players
      .filter(q => q !== p && (!teams || q.team !== p.team))
      .flatMap(q => this.aims.get(q.id)?.to ?? []);
    let to: Spot = { x: 0, y: 0, z: 0 };
    let along = BEYOND;
    let best = -Infinity;
    for (let i = 0; i < 40; i++) {
      const { x, z } = places[Math.floor(rnd() * places.length)];
      const near = loot[Math.floor(rnd() * loot.length)];
      const at = near ? { x: near[0], y: near[1], z: near[2] } : { x, y: lieAt(world, x, z), z };
      const clear = Math.min(SPREAD, ...taken.map(o => Math.hypot(o.x - at.x, o.z - at.z)));
      const aside = Math.abs((at.x - flight.x0) * dz - (at.z - flight.z0) * dx);
      const score = clear - Math.max(0, aside - STRAY) * 2;
      if (score <= best) continue;
      best = score;
      to = at;
      along = (at.x - flight.x0) * dx + (at.z - flight.z0) * dz;
      if (score >= SPREAD) break;
    }
    const leave = (along + LIP + (rnd() - 0.6) * 90) / PACE / TICK;
    this.aims.set(p.id, { to, at: clamp(leave, 0, ticksOf(flight)) });
  }
  /** What they do this tick, in the plane or on the way down. */
  steps(p: Player): Step[] {
    const { to, at } = this.aims.get(p.id)!;
    const b = jumper(p);
    const still = { ...IDLE, b: holding(p.weapon.gun) };
    if (!b.aboard) return [{ seq: 1, k: tidy({ ...still, ...steer(b, b.air!, to) }) }];
    // The way back is clear from every stand.
    const isTime = b.aboard.t >= at - (LIP - b.aboard.at.z) / RUN / TICK;
    const way = isTime ? { fwd: 1, yaw: headingOf(this.m.flight) + Math.PI } : { yaw: p.yaw };
    return [{ seq: 1, k: tidy({ ...still, ...way }) }];
  }
}
