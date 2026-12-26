// Where each robot means to come down, when it leaves the plane for there, and how it steers on the way.
import { clamp } from '../../../kit/math.ts';
import type { Step } from '../../../engine/inbox.ts';
import { lieAt } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../fight/messages.ts';
import { RUN } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { BEYOND, LIP, PACE, headingOf, ticksOf } from '../flight.ts';
import type { Splashdown } from '../match.ts';
import { jumper, type Spot } from '../parts.ts';
import { steer } from '../pilot.ts';
import { LOOT, PLACES } from '../places.ts';

/**
 * How far from the plane's line they pick somewhere to land, and how far is far enough from where the other side's
 * robots will, in metres.
 */
const STRAY = 190;
const SPREAD = 110;
type Aim = { to: Spot; /** Ticks aloft at which they leave the plane. */ at: number };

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
    const { flight: f, players, teams, rnd, world } = this.m;
    const h = headingOf(f);
    const dx = -Math.sin(h);
    const dz = -Math.cos(h);
    const foes = players
      .filter(q => q !== p && (!teams || q.team !== p.team))
      .flatMap(q => this.aims.get(q.id)?.to ?? []);
    let to: Spot = { x: 0, y: 0, z: 0 };
    let along = BEYOND;
    let best = -Infinity;
    for (let i = 0; i < 40; i++) {
      const { x, z } = PLACES[Math.floor(rnd() * PLACES.length)];
      const near = LOOT[Math.floor(rnd() * LOOT.length)];
      const at = near ? { x: near[0], y: near[1], z: near[2] } : { x, y: lieAt(world, x, z), z };
      const clear = Math.min(SPREAD, ...foes.map(o => Math.hypot(o.x - at.x, o.z - at.z)));
      const aside = Math.abs((at.x - f.x0) * dz - (at.z - f.z0) * dx);
      const score = clear - Math.max(0, aside - STRAY) * 2;
      if (score <= best) continue;
      best = score;
      to = at;
      along = (at.x - f.x0) * dx + (at.z - f.z0) * dz;
      if (score >= SPREAD) break;
    }
    this.aims.set(p.id, { to, at: clamp((along + LIP + (rnd() - 0.6) * 90) / PACE / TICK, 0, ticksOf(f)) });
  }
  /** What they do this tick, in the plane or on the way down. */
  steps(p: Player): Step[] {
    const b = jumper(p);
    const { to, at } = this.aims.get(p.id)!;
    const hold = K.holding(p.weapon.gun);
    if (!b.aboard) return [{ seq: 1, k: K.tidy({ ...K.IDLE, ...steer(b, b.air!, to), b: hold }) }];
    // The way back is clear from every stand.
    const go = b.aboard.t >= at - (LIP - b.aboard.at.z) / RUN / TICK;
    return [
      {
        seq: 1,
        k: K.tidy({
          ...K.IDLE,
          b: hold,
          ...(go ? { fwd: 1, yaw: headingOf(this.m.flight) + Math.PI } : { yaw: p.yaw }),
        }),
      },
    ];
  }
}
